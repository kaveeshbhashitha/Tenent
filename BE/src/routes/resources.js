const router = require('express').Router();
const prisma = require('../db');
const { auth, allowRoles } = require('../middleware/auth');
router.use(auth);
const tenant = req => req.user.tenantId;

router.get('/properties', async (req, res, next) => {
  try {
    const rows = await prisma.property.findMany({ where: req.user.role === 'SUPER_ADMIN' ? {} : { tenantId: tenant(req) }, include: { _count: { select: { rooms: true } } }, orderBy: { createdAt: 'desc' } });
    res.json(rows);
  } catch(e) { next(e); }
});
router.post('/properties', allowRoles('TENANT_ADMIN','MANAGER','SUPER_ADMIN'), async (req,res,next) => {
  try {
    const { name, address, city, country, description, phone } = req.body;
    if (!name || !address || !city) return res.status(400).json({message:'Name, address and city are required'});
    const tenantId = req.user.role === 'SUPER_ADMIN' ? req.body.tenantId : tenant(req);
    if (!tenantId) return res.status(400).json({message:'tenantId is required'});
    res.status(201).json(await prisma.property.create({data:{tenantId,name,address,city,country:country || 'Sri Lanka',description,phone}}));
  } catch(e) { next(e); }
});
router.get('/rooms', async (req,res,next) => {
  try {
    const where = req.user.role === 'SUPER_ADMIN' ? {} : { property: { tenantId: tenant(req) } };
    res.json(await prisma.room.findMany({where,include:{property:true},orderBy:{createdAt:'desc'}}));
  } catch(e) { next(e); }
});
router.post('/rooms', allowRoles('TENANT_ADMIN','MANAGER','SUPER_ADMIN'), async (req,res,next) => {
  try {
    const {propertyId,name,roomType,capacity,basePrice,currency,description}=req.body;
    if(!propertyId || !name || !roomType || basePrice == null) return res.status(400).json({message:'Property, name, type and price are required'});
    const property = await prisma.property.findUnique({where:{id:propertyId}});
    if(!property || (req.user.role !== 'SUPER_ADMIN' && property.tenantId !== tenant(req))) return res.status(404).json({message:'Property not found'});
    res.status(201).json(await prisma.room.create({data:{propertyId,name,roomType,capacity:Number(capacity || 2),basePrice,currency:currency || 'LKR',description}}));
  } catch(e) { next(e); }
});
router.get('/guests', async(req,res,next)=>{
  try { res.json(await prisma.guest.findMany({where:req.user.role==='SUPER_ADMIN'?{}:{tenantId:tenant(req)},orderBy:{createdAt:'desc'}})); } catch(e){next(e);}
});
router.post('/guests', async(req,res,next)=>{
  try {
    if(!tenant(req)) return res.status(400).json({message:'Tenant context required'});
    const {fullName,email,phone,country,notes}=req.body;
    if(!fullName) return res.status(400).json({message:'Guest name is required'});
    res.status(201).json(await prisma.guest.create({data:{tenantId:tenant(req),fullName,email,phone,country,notes}}));
  } catch(e){next(e);}
});
router.get('/bookings', async(req,res,next)=>{
  try {
    const rows=await prisma.booking.findMany({where:req.user.role==='SUPER_ADMIN'?{}:{tenantId:tenant(req)},include:{guest:true,room:{include:{property:true}},payments:true},orderBy:{checkIn:'desc'}});
    res.json(rows);
  } catch(e){next(e);}
});
router.post('/bookings', allowRoles('TENANT_ADMIN','MANAGER','STAFF'), async(req,res,next)=>{
  try {
    const {roomId,guestId,checkIn,checkOut,adults,children,specialRequests}=req.body;
    if(!roomId||!guestId||!checkIn||!checkOut) return res.status(400).json({message:'Room, guest and dates are required'});
    const start=new Date(checkIn), end=new Date(checkOut);
    const nights=Math.ceil((end-start)/86400000);
    if(!Number.isFinite(nights)||nights<1) return res.status(400).json({message:'Check-out must be after check-in'});
    const room=await prisma.room.findUnique({where:{id:roomId},include:{property:true}});
    const guest=await prisma.guest.findUnique({where:{id:guestId}});
    if(!room||!guest||room.property.tenantId!==tenant(req)||guest.tenantId!==tenant(req)) return res.status(404).json({message:'Room or guest not found'});
    const clash=await prisma.booking.findFirst({where:{roomId, status:{notIn:['CANCELLED','CHECKED_OUT','NO_SHOW']},checkIn:{lt:end},checkOut:{gt:start}}});
    if(clash) return res.status(409).json({message:'Room is not available for the selected dates'});
    const total=Number(room.basePrice)*nights;
    res.status(201).json(await prisma.booking.create({data:{tenantId:tenant(req),roomId,guestId,checkIn:start,checkOut:end,nights,adults:Number(adults||1),children:Number(children||0),totalAmount:total,specialRequests,status:'CONFIRMED'},include:{guest:true,room:true}}));
  } catch(e){next(e);}
});
router.patch('/bookings/:id/status', allowRoles('TENANT_ADMIN','MANAGER','STAFF'), async(req,res,next)=>{
  try {
    const allowed=['PENDING','CONFIRMED','CHECKED_IN','CHECKED_OUT','CANCELLED','NO_SHOW'];
    if(!allowed.includes(req.body.status)) return res.status(400).json({message:'Invalid booking status'});
    const found=await prisma.booking.findFirst({where:{id:req.params.id,tenantId:tenant(req)}});
    if(!found) return res.status(404).json({message:'Booking not found'});
    res.json(await prisma.booking.update({where:{id:found.id},data:{status:req.body.status}}));
  } catch(e){next(e);}
});
router.post('/bookings/:id/payments', allowRoles('TENANT_ADMIN','MANAGER','STAFF'), async(req,res,next)=>{
  try {
    const booking=await prisma.booking.findFirst({where:{id:req.params.id,tenantId:tenant(req)}});
    const amount=Number(req.body.amount);
    if(!booking) return res.status(404).json({message:'Booking not found'});
    if(!Number.isFinite(amount)||amount<=0) return res.status(400).json({message:'Payment amount must be positive'});
    const result=await prisma.$transaction(async tx=>{
      const payment=await tx.payment.create({data:{bookingId:booking.id,amount,method:req.body.method||'CASH',reference:req.body.reference}});
      const amountPaid=Number(booking.amountPaid)+amount;
      const paymentStatus=amountPaid>=Number(booking.totalAmount)?'PAID':'PARTIALLY_PAID';
      await tx.booking.update({where:{id:booking.id},data:{amountPaid,paymentStatus}});
      return payment;
    });
    res.status(201).json(result);
  } catch(e){next(e);}
});
module.exports=router;
