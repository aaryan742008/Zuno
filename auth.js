const router  = require('express').Router();
const jwt     = require('jsonwebtoken');
const db      = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const DEV_OTP  = '123456';
const otpStore = new Map(); // phone -> { otp, expiresAt }

// POST /api/auth/send-otp
router.post('/send-otp', async (req, res) => {
  const { phone } = req.body;
  if (!phone) return res.status(400).json({ message: 'Phone is required' });

  // Dev mode: OTP is always 123456
  // Production: replace with Twilio / AWS SNS call here
  otpStore.set(phone, { otp: DEV_OTP, expiresAt: Date.now() + 10 * 60 * 1000 });
  console.log(`[OTP] ${phone} → ${DEV_OTP} (dev mode)`);

  res.json({ success: true, message: 'OTP sent' });
});

// POST /api/auth/verify-otp
router.post('/verify-otp', async (req, res) => {
  const { phone, otp } = req.body;
  if (!phone || !otp) return res.status(400).json({ message: 'Phone and OTP required' });

  const record = otpStore.get(phone);
  if (!record)              return res.status(400).json({ message: 'No OTP found. Request a new one.' });
  if (Date.now() > record.expiresAt) { otpStore.delete(phone); return res.status(400).json({ message: 'OTP expired' }); }
  if (record.otp !== otp)  return res.status(400).json({ message: 'Invalid OTP' });

  otpStore.delete(phone);

  const result = await db.query(
    `INSERT INTO users (phone)
     VALUES ($1)
     ON CONFLICT (phone) DO UPDATE SET updated_at = NOW()
     RETURNING id, phone, name, avatar_url, status_message, created_at`,
    [phone]
  );
  const user  = result.rows[0];
  const token = jwt.sign({ userId: user.id, phone: user.phone }, process.env.JWT_SECRET, { expiresIn: '30d' });

  res.json({ token, user });
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  const result = await db.query(
    'SELECT id, phone, name, avatar_url, status_message, created_at FROM users WHERE id = $1',
    [req.userId]
  );
  if (!result.rows.length) return res.status(404).json({ message: 'User not found' });
  res.json(result.rows[0]);
});

// PATCH /api/auth/profile
router.patch('/profile', requireAuth, async (req, res) => {
  const { name, avatar_url, status_message } = req.body;
  const result = await db.query(
    `UPDATE users SET
       name = COALESCE($1, name),
       avatar_url = COALESCE($2, avatar_url),
       status_message = COALESCE($3, status_message),
       updated_at = NOW()
     WHERE id = $4
     RETURNING id, phone, name, avatar_url, status_message`,
    [name, avatar_url, status_message, req.userId]
  );
  res.json(result.rows[0]);
});

module.exports = router;