const router = require('express').Router();
const db     = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// GET /api/chats
router.get('/', requireAuth, async (req, res) => {
  const result = await db.query(
    `SELECT c.*, 
       (SELECT content FROM messages WHERE chat_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message,
       (SELECT created_at FROM messages WHERE chat_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message_at,
       (SELECT COUNT(*) FROM messages WHERE chat_id = c.id AND status != 'read' AND sender_id != $1) as unread_count
     FROM chats c
     JOIN chat_members cm ON cm.chat_id = c.id
     WHERE cm.user_id = $1
     ORDER BY last_message_at DESC NULLS LAST`,
    [req.userId]
  );
  res.json(result.rows);
});

// POST /api/chats  (direct chat)
router.post('/', requireAuth, async (req, res) => {
  const { userId } = req.body;

  // Check if direct chat already exists
  const existing = await db.query(
    `SELECT c.id FROM chats c
     JOIN chat_members a ON a.chat_id = c.id AND a.user_id = $1
     JOIN chat_members b ON b.chat_id = c.id AND b.user_id = $2
     WHERE c.type = 'direct'`,
    [req.userId, userId]
  );
  if (existing.rows.length) return res.json(existing.rows[0]);

  const chat = await db.query(
    `INSERT INTO chats (type, created_by) VALUES ('direct', $1) RETURNING *`,
    [req.userId]
  );
  const chatId = chat.rows[0].id;
  await db.query('INSERT INTO chat_members (chat_id, user_id) VALUES ($1,$2),($1,$3)', [chatId, req.userId, userId]);

  res.status(201).json(chat.rows[0]);
});

// POST /api/chats/group
router.post('/group', requireAuth, async (req, res) => {
  const { name, memberIds } = req.body;
  const chat = await db.query(
    `INSERT INTO chats (type, name, created_by) VALUES ('group', $1, $2) RETURNING *`,
    [name, req.userId]
  );
  const chatId = chat.rows[0].id;
  const allIds = [...new Set([req.userId, ...memberIds])];
  for (const uid of allIds) {
    await db.query('INSERT INTO chat_members (chat_id, user_id, role) VALUES ($1,$2,$3)',
      [chatId, uid, uid === req.userId ? 'admin' : 'member']);
  }
  res.status(201).json(chat.rows[0]);
});

module.exports = router;