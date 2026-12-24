const router = require('express').Router();
const prisma = require('../db');

const activeBookingStatuses = ['PENDING', 'CONFIRMED', 'CHECKED_IN'];

function parseStay(checkIn, checkOut) {
  if (typeof checkIn !== 'string' || typeof checkOut !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut)) return null;
  const start = new Date(`${checkIn}T00:00:00.000Z`);
  const end = new Date(`${checkOut}T00:00:00.000Z`);
  const nights = Math.round((end - start) / 86400000);
  if (!Number.isFinite(nights) || nights < 1 ||
      start.toISOString().slice(0, 10) !== checkIn || end.toISOString().slice(0, 10) !== checkOut) return null;
  return { start, end, nights };
}

router.get('/:slug', async (req, res, next) => {
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { slug: req.params.slug, isActive: true },
      select: {
        id: true, name: true, slug: true, logoUrl: true, coverImageUrl: true, primaryColor: true, theme: true,
        properties: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
          select: {
            id: true, name: true, description: true, imageUrl: true, address: true, city: true, country: true, phone: true,
            rooms: {
              where: { isActive: true },
              orderBy: { name: 'asc' },
              select: { id: true, name: true, roomType: true, description: true, imageUrl: true, capacity: true, basePrice: true, currency: true }
            }
          }
        }
      }
    });
    if (!tenant) return res.status(404).json({ message: 'Property site not found' });
    res.json(tenant);
  } catch (e) { next(e); }
});

router.get('/:slug/availability', async (req, res, next) => {
  try {
    const stay = parseStay(req.query.checkIn, req.query.checkOut);
    if (!stay) return res.status(400).json({ message: 'Valid check-in and check-out dates are required' });
    const partySize = Number(req.query.guests || 1);
    if (!Number.isInteger(partySize) || partySize < 1) return res.status(400).json({ message: 'Guests must be a positive whole number' });
    const tenant = await prisma.tenant.findFirst({ where: { slug: req.params.slug, isActive: true }, select: { id: true } });
    if (!tenant) return res.status(404).json({ message: 'Property site not found' });

    const rooms = await prisma.room.findMany({
      where: {
        isActive: true, capacity: { gte: partySize },
        property: { tenantId: tenant.id, isActive: true },
        bookings: {
          none: {
            status: { in: activeBookingStatuses },
            checkIn: { lt: stay.end },
            checkOut: { gt: stay.start }
          }
        }
      },
      include: { property: { select: { id: true, name: true, city: true, country: true, imageUrl: true } } },
      orderBy: [{ property: { name: 'asc' } }, { name: 'asc' }]
    });
    res.json(rooms);
  } catch (e) { next(e); }
});

router.post('/:slug/bookings', async (req, res, next) => {
  try {
    const { roomId, checkIn, checkOut, fullName, email, phone, country, adults, children, specialRequests } = req.body || {};
    if (typeof roomId !== 'string' || typeof fullName !== 'string' || !fullName.trim() || !checkIn || !checkOut) {
      return res.status(400).json({ message: 'Room, guest name, check-in and check-out are required' });
    }
    if ([email, phone, country, specialRequests].some(value => value != null && typeof value !== 'string')) {
      return res.status(400).json({ message: 'Guest contact details and special requests must be text' });
    }
    const stay = parseStay(checkIn, checkOut);
    if (!stay) return res.status(400).json({ message: 'Check-out must be after check-in using valid dates' });
    const adultCount = Number(adults || 1);
    const childCount = Number(children || 0);
    if (!Number.isInteger(adultCount) || adultCount < 1 || !Number.isInteger(childCount) || childCount < 0) {
      return res.status(400).json({ message: 'Enter a valid number of adults and children' });
    }
    const normalizedEmail = email?.trim().toLowerCase() || null;
    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ message: 'Enter a valid email address' });
    }

    const tenant = await prisma.tenant.findFirst({ where: { slug: req.params.slug, isActive: true }, select: { id: true } });
    if (!tenant) return res.status(404).json({ message: 'Property site not found' });
    const room = await prisma.room.findFirst({
      where: { id: roomId, isActive: true, property: { tenantId: tenant.id, isActive: true } },
      include: { property: true }
    });
    if (!room) return res.status(404).json({ message: 'Room not found' });
    if (adultCount + childCount > room.capacity) return res.status(400).json({ message: 'Guest count exceeds room capacity' });

    const booking = await prisma.$transaction(async tx => {
      const clash = await tx.booking.findFirst({
        where: {
          roomId, status: { in: activeBookingStatuses },
          checkIn: { lt: stay.end }, checkOut: { gt: stay.start }
        },
        select: { id: true }
      });
      if (clash) return null;

      const existingGuest = normalizedEmail
        ? await tx.guest.findFirst({ where: { tenantId: tenant.id, email: normalizedEmail } })
        : null;
      const guest = existingGuest || await tx.guest.create({
        data: {
          tenantId: tenant.id,
          fullName: fullName.trim(),
          email: normalizedEmail,
          phone: phone?.trim() || null,
          country: country?.trim() || null
        }
      });
      return tx.booking.create({
        data: {
          tenantId: tenant.id, roomId, guestId: guest.id,
          checkIn: stay.start, checkOut: stay.end, nights: stay.nights,
          adults: adultCount, children: childCount,
          totalAmount: Number(room.basePrice) * stay.nights,
          currency: room.currency,
          specialRequests: specialRequests?.trim() || null,
          status: 'PENDING'
        },
        include: { guest: true, room: { include: { property: true } } }
      });
    });
    if (!booking) return res.status(409).json({ message: 'Room is no longer available for the selected dates' });
    res.status(201).json({ message: 'Booking request submitted', booking });
  } catch (e) { next(e); }
});

module.exports = router;
