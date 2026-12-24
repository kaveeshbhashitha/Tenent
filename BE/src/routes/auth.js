const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../db');
const { auth } = require('../middleware/auth');

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });
    const user = await prisma.user.findUnique({ where: { email }, include: { tenant: true } });
    if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash)))
      return res.status(401).json({ message: 'Invalid email or password' });
    if (user.tenant && !user.tenant.isActive) return res.status(403).json({ message: 'Tenant account is disabled' });
    const token = jwt.sign({ sub: user.id, tenantId: user.tenantId, role: user.role, email: user.email, name: user.name },
      process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '12h' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, tenantId: user.tenantId, tenant: user.tenant } });
  } catch (e) { next(e); }
});
router.get('/me', auth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.sub }, include: { tenant: true }, select: undefined });
    if (!user) return res.status(404).json({ message: 'User not found' });
    const { passwordHash, ...safe } = user;
    res.json(safe);
  } catch (e) { next(e); }
});
module.exports = router;
