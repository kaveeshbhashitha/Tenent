const jwt = require('jsonwebtoken');
const prisma = require('../db');

async function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Authentication required' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
  if (req.user.tenantId) {
    try {
      const tenant = await prisma.tenant.findUnique({ where: { id: req.user.tenantId }, select: { isActive: true } });
      if (!tenant || !tenant.isActive) return res.status(403).json({ message: 'Tenant account is disabled' });
    } catch (e) {
      return next(e);
    }
  }
  next();
}

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ message: 'Insufficient permissions' });
    next();
  };
}
module.exports = { auth, allowRoles };
