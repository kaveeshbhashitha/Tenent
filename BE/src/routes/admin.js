const router=require('express').Router();
const prisma=require('../db');
const bcrypt=require('bcryptjs');
const {auth,allowRoles}=require('../middleware/auth');
router.use(auth,allowRoles('SUPER_ADMIN'));
router.get('/tenants',async(req,res,next)=>{try{res.json(await prisma.tenant.findMany({include:{_count:{select:{users:true,properties:true,bookings:true}}},orderBy:{createdAt:'desc'}}));}catch(e){next(e);}});
router.post('/tenants',async(req,res,next)=>{
 try{
  const {name,slug,ownerName,ownerEmail,ownerPassword,logoUrl,primaryColor,theme}=req.body||{};
  if(typeof name!=='string'||!name.trim()||typeof slug!=='string'||typeof ownerName!=='string'||!ownerName.trim()||typeof ownerEmail!=='string'||typeof ownerPassword!=='string'||ownerPassword.length<10) return res.status(400).json({message:'Provide tenant details and an owner password of at least 10 characters'});
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim().toLowerCase())) return res.status(400).json({message:'Use a URL-safe slug with lowercase letters, numbers and hyphens'});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail.trim())) return res.status(400).json({message:'Provide a valid owner email address'});
  if(primaryColor!==undefined&&!/^#[0-9a-fA-F]{6}$/.test(primaryColor)) return res.status(400).json({message:'Primary color must be a six-digit hex color'});
  if(theme!==undefined&&!['light','dark'].includes(theme)) return res.status(400).json({message:'Theme must be light or dark'});
  const hash=await bcrypt.hash(ownerPassword,12);
  const created=await prisma.tenant.create({data:{name:name.trim(),slug:slug.trim().toLowerCase(),logoUrl:logoUrl||null,primaryColor:primaryColor||'#2563eb',theme:theme||'light',users:{create:{name:ownerName.trim(),email:ownerEmail.trim().toLowerCase(),passwordHash:hash,role:'TENANT_ADMIN'}}}});
  res.status(201).json(created);
 }catch(e){if(e.code==='P2002')return res.status(409).json({message:'Tenant slug or email already exists'});next(e);}
});
router.patch('/tenants/:id',async(req,res,next)=>{
 try{
  const {name,slug,logoUrl,primaryColor,theme}=req.body||{};
  if(name!==undefined&&(typeof name!=='string'||!name.trim())) return res.status(400).json({message:'Tenant name is required'});
  if(logoUrl!==undefined&&logoUrl!==null&&typeof logoUrl!=='string') return res.status(400).json({message:'Logo URL must be text'});
  if(slug!==undefined&&typeof slug!=='string') return res.status(400).json({message:'Slug must be text'});
  if(slug!==undefined&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(slug).toLowerCase())) return res.status(400).json({message:'Use a URL-safe slug with lowercase letters, numbers and hyphens'});
  if(primaryColor!==undefined&&!/^#[0-9a-fA-F]{6}$/.test(primaryColor)) return res.status(400).json({message:'Primary color must be a six-digit hex color'});
  if(theme!==undefined&&!['light','dark'].includes(theme)) return res.status(400).json({message:'Theme must be light or dark'});
  const data={};
  if(name!==undefined)data.name=name.trim();
  if(slug!==undefined)data.slug=slug.toLowerCase();
  if(logoUrl!==undefined)data.logoUrl=logoUrl||null;
  if(primaryColor!==undefined)data.primaryColor=primaryColor;
  if(theme!==undefined)data.theme=theme;
  res.json(await prisma.tenant.update({where:{id:req.params.id},data}));
 }catch(e){if(e.code==='P2002')return res.status(409).json({message:'Tenant slug already exists'});if(e.code==='P2025')return res.status(404).json({message:'Tenant not found'});next(e);}
});
router.patch('/tenants/:id/status',async(req,res,next)=>{
 try{if(typeof req.body?.isActive!=='boolean')return res.status(400).json({message:'isActive must be a boolean'});res.json(await prisma.tenant.update({where:{id:req.params.id},data:{isActive:req.body.isActive}}));}catch(e){if(e.code==='P2025')return res.status(404).json({message:'Tenant not found'});next(e);}
});
module.exports=router;
