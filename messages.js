const router = require('express').Router();
const db     = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// GET /api/messages/:chatId
router.get('/:chatId', requireAuth, async (req, res) => {
  const { chatId } = req.params;
  const { cursor } = req.query;
  const result = await db.query(
    `SELECT m.*, u.name as sender_name, u.avatar_url as sender_avatar
     FROM messages m
     JOIN users u ON u.id = m.sender_id
     WHERE m.chat_id = $1 ${cursor ? 'AND m.created_at < $3' : ''}
     ORDER BY m.created_at DESC
     LIMIT 50`,
    cursor ? [chatId, req.userId, cursor] : [chatId, req.userId]
  );
  res.json(result.rows.reverse());
});

// POST /api/messages/send
router.post('/send', requireAuth, async (req, res) => {
  const { chatId, message } = req.body;
  const { type = 'text', content, media_url, reply_to } = message;

  const result = await db.query(
    `INSERT INTO messages (chat_id, sender_id, type, content, media_url, reply_to)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [chatId, req.userId, type, content, media_url, reply_to]
  );

  await db.query('UPDATE chats SET updated_at = NOW() WHERE id = $1', [chatId]);

  res.status(201).json(result.rows[0]);
});

// POST /api/messages/:messageId/reaction
router.post('/:messageId/reaction', requireAuth, async (req, res) => {
  const { emoji } = req.body;
  await db.query(
    `INSERT INTO reactions (message_id, user_id, emoji)
     VALUES ($1, $2, $3)
     ON CONFLICT (message_id, user_id) DO UPDATE SET emoji = $3`,
    [req.params.messageId, req.userId, emoji]
  );
  res.json({ success: true });
});

module.exports = router;