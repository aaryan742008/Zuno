const router = require('express').Router();
const crypto = require('crypto');
const db     = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// POST /api/contacts/sync
router.post('/sync', requireAuth, async (req, res) => {
  const { contacts } = req.body; // [{ name, phone }]
  const hashed = contacts.map(c => ({
    name: c.name,
    hash: crypto.createHash('sha256').update(c.phone.replace(/\D/g, '')).digest('hex'),
    phone: c.phone,
  }));

  // Find which contacts are on Zuno
  const phones = contacts.map(c => c.phone.replace(/\D/g, ''));
  const result = await db.query(
    `SELECT id, phone FROM users WHERE phone = ANY($1::text[])`, [phones]
  );

  for (const user of result.rows) {
    const contact = contacts.find(c => c.phone.replace(/\D/g, '') === user.phone.replace(/\D/g, ''));
    await db.query(
      `INSERT INTO contacts (user_id, contact_user_id, name)
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [req.userId, user.id, contact?.name]
    );
  }

  res.json({ synced: result.rows.length });
});

// GET /api/contacts
router.get('/', requireAuth, async (req, res) => {
  const result = await db.query(
    `SELECT u.id, u.phone, u.name, u.avatar_url, c.name as contact_name
     FROM contacts c
     JOIN users u ON u.id = c.contact_user_id
     WHERE c.user_id = $1`,
    [req.userId]
  );
  res.json(result.rows);
});
module.exports = router;