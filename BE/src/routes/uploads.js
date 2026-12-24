const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs/promises');
const prisma = require('../db');
const { auth, allowRoles } = require('../middleware/auth');

const uploadDir = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads'));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
const fields = {
  'tenant-logo': { model: 'tenant', field: 'logoUrl' },
  'tenant-cover': { model: 'tenant', field: 'coverImageUrl' },
  property: { model: 'property', field: 'imageUrl' },
  room: { model: 'room', field: 'imageUrl' }
};

function receiveImage(req, res, next) {
  upload.single('image')(req, res, error => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ message: 'Image must be 5 MB or smaller' });
    }
    return res.status(400).json({ message: 'Upload one image file using the image field' });
  });
}

function imageFormat(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

async function findTarget(scope, id, user) {
  const isPlatformAdmin = user.role === 'SUPER_ADMIN';
  const tenantId = isPlatformAdmin ? undefined : user.tenantId;
  if (scope === 'tenant-logo' || scope === 'tenant-cover') {
    if (!isPlatformAdmin && id !== tenantId) return null;
    return prisma.tenant.findFirst({
      where: { id },
      select: { id: true, logoUrl: true, coverImageUrl: true }
    });
  }
  if (scope === 'property') {
    return prisma.property.findFirst({
      where: isPlatformAdmin ? { id } : { id, tenantId },
      select: { id: true, tenantId: true, imageUrl: true }
    });
  }
  if (scope === 'room') {
    return prisma.room.findFirst({
      where: isPlatformAdmin ? { id } : { id, property: { tenantId } },
      select: { id: true, imageUrl: true, property: { select: { tenantId: true } } }
    });
  }
  return null;
}

async function updateTarget(scope, id, imageUrl) {
  const { model, field } = fields[scope];
  return prisma[model].update({ where: { id }, data: { [field]: imageUrl } });
}

function storedFileName(url) {
  if (typeof url !== 'string') return null;
  const match = /^\/uploads\/([0-9a-f-]+\.(?:jpg|png|webp))$/.exec(url);
  return match ? match[1] : null;
}

async function removeStoredImage(url) {
  const name = storedFileName(url);
  if (!name) return;
  try {
    await fs.unlink(path.join(uploadDir, name));
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Unable to remove replaced image:', error);
  }
}

router.use(auth, allowRoles('SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER'));
router.post('/:scope/:id', receiveImage, async (req, res, next) => {
  let newPath;
  try {
    const config = fields[req.params.scope];
    if (!config) return res.status(404).json({ message: 'Image upload target not found' });
    if (!req.file) return res.status(400).json({ message: 'Select an image to upload' });
    const extension = imageFormat(req.file.buffer);
    if (!extension) return res.status(415).json({ message: 'Upload a JPEG, PNG, or WebP image' });

    const target = await findTarget(req.params.scope, req.params.id, req.user);
    if (!target) return res.status(404).json({ message: 'Upload target not found' });

    const filename = `${crypto.randomUUID()}.${extension}`;
    await fs.mkdir(uploadDir, { recursive: true });
    newPath = path.join(uploadDir, filename);
    await fs.writeFile(newPath, req.file.buffer, { flag: 'wx' });
    const imageUrl = `/uploads/${filename}`;
    try {
      await updateTarget(req.params.scope, req.params.id, imageUrl);
    } catch (error) {
      try {
        await fs.unlink(newPath);
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') console.error('Unable to clean up failed image upload:', cleanupError);
      }
      throw error;
    }

    const oldImage = target[config.field];
    if (oldImage !== imageUrl) await removeStoredImage(oldImage);
    res.status(201).json({ imageUrl });
  } catch (error) {
    next(error);
  }
});

module.exports = { router, uploadDir };
