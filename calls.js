const router = require('express').Router();
const db     = require('../config/db');
const { requireAuth } = require('../middleware/auth');

router.post('/start', requireAuth, async (req, res) => {
  const { receiverId, callType } = req.body;
  const result = await db.query(
    `INSERT INTO calls (caller_id, receiver_id, type) VALUES ($1,$2,$3) RETURNING *`,
    [req.userId, receiverId, callType || 'audio']
  );
  res.status(201).json(result.rows[0]);
});

router.post('/end', requireAuth, async (req, res) => {
  const { callId } = req.body;
  const result = await db.query(
    `UPDATE calls SET status='ended', ended_at=NOW(),
       duration_secs = EXTRACT(EPOCH FROM (NOW() - started_at))::int
     WHERE id=$1 RETURNING *`,
    [callId]
  );
  res.json(result.rows[0]);
});

router.get('/', requireAuth, async (req, res) => {
  const result = await db.query(
    `SELECT c.*, 
       u.name as other_name, u.avatar_url as other_avatar
     FROM calls c
     JOIN users u ON u.id = CASE WHEN c.caller_id=$1 THEN c.receiver_id ELSE c.caller_id END
     WHERE c.caller_id=$1 OR c.receiver_id=$1
     ORDER BY c.started_at DESC LIMIT 50`,
    [req.userId]
  );
  res.json(result.rows);
});

module.exports = router;