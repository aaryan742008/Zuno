const router     = require('express').Router();
const multer     = require('multer');
const cloudinary = require('../config/cloudinary');
const { requireAuth } = require('../middleware/auth');

const storage = multer.memoryStorage();
const upload  = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

// POST /api/upload
router.post('/', requireAuth, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file provided' });

  const b64    = req.file.buffer.toString('base64');
  const dataURI = `data:${req.file.mimetype};base64,${b64}`;

  const result = await cloudinary.uploader.upload(dataURI, {
    resource_type: 'auto',
    folder: 'zuno',
  });

  res.json({
    file_url:  result.secure_url,
    public_id: result.public_id,
    type:      result.resource_type,
  });
});

module.exports = router;