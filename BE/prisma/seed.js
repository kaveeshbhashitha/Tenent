require('dotenv').config();
const { PrismaClient, UserRole } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('ChangeMe123!', 12);
  await prisma.user.upsert({
    where: { email: 'admin@homestay.local' },
    update: {},
    create: { name: 'Platform Admin', email: 'admin@homestay.local', passwordHash, role: UserRole.SUPER_ADMIN }
  });
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'demo-homestay' },
    update: {},
    create: { name: 'Demo Homestay', slug: 'demo-homestay' }
  });
  await prisma.user.upsert({
    where: { email: 'owner@demo.homestay.local' },
    update: {},
    create: { tenantId: tenant.id, name: 'Demo Owner', email: 'owner@demo.homestay.local', passwordHash, role: UserRole.TENANT_ADMIN }
  });
  const property = await prisma.property.findFirst({ where: { tenantId: tenant.id, name: 'Ocean View Villa' } });
  if (!property) {
    await prisma.property.create({
      data: { tenantId: tenant.id, name: 'Ocean View Villa', address: 'Beach Road', city: 'Unawatuna',
        rooms: { create: [
          { name: 'Deluxe Room 1', roomType: 'Deluxe', capacity: 2, basePrice: 12500 },
          { name: 'Family Suite', roomType: 'Suite', capacity: 4, basePrice: 22000 }
        ] } }
    });
  }
  console.log('Seed completed. Change the demo passwords immediately.');
}
main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
