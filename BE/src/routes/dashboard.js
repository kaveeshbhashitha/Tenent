const router = require('express').Router();
const prisma = require('../db');
const { auth } = require('../middleware/auth');
router.use(auth);
router.get('/', async (req, res, next) => {
  try {
    if (!req.user.tenantId) return res.json({ platform: true });
    const tenantId = req.user.tenantId;
    const [properties, rooms, bookings, guests, activeBookings, revenue] = await Promise.all([
      prisma.property.count({ where: { tenantId } }),
      prisma.room.count({ where: { property: { tenantId } } }),
      prisma.booking.count({ where: { tenantId } }),
      prisma.guest.count({ where: { tenantId } }),
      prisma.booking.count({ where: { tenantId, status: { in: ['CONFIRMED', 'CHECKED_IN'] } } }),
      prisma.payment.aggregate({ where: { booking: { tenantId } }, _sum: { amount: true } })
    ]);
    const recentBookings = await prisma.booking.findMany({
      where: { tenantId }, take: 6, orderBy: { createdAt: 'desc' },
      include: { guest: true, room: { include: { property: true } } }
    });
    res.json({ properties, rooms, bookings, guests, activeBookings, revenue: Number(revenue._sum.amount || 0), recentBookings });
  } catch (e) { next(e); }
});
module.exports = router;
