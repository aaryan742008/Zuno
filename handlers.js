const jwt = require('jsonwebtoken');
const db  = require('../config/db');

const onlineUsers = new Map(); // userId -> socketId

function registerSocketHandlers(io) {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Unauthorized'));
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = payload.userId;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    onlineUsers.set(userId, socket.id);
    io.emit('user:online', { userId });

    // Join chat rooms
    socket.on('chat:join',  ({ chatId }) => socket.join(chatId));
    socket.on('chat:leave', ({ chatId }) => socket.leave(chatId));

    // Typing indicator
    socket.on('typing', ({ chatId, isTyping }) => {
      socket.to(chatId).emit('typing', { userId, chatId, isTyping });
    });

    // New message
    socket.on('message:send', async ({ chatId, message }) => {
      try {
        const result = await db.query(
          `INSERT INTO messages (chat_id, sender_id, type, content, media_url, reply_to)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
          [chatId, userId, message.type || 'text', message.content, message.media_url, message.reply_to]
        );
        const saved = result.rows[0];
        io.to(chatId).emit('message:new', { chatId, message: saved });
      } catch (e) {
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Message seen
    socket.on('message:seen', async ({ chatId, messageIds }) => {
      await db.query(
        `UPDATE messages SET status='read' WHERE id = ANY($1::uuid[]) AND sender_id != $2`,
        [messageIds, userId]
      );
      socket.to(chatId).emit('message:seen', { chatId, messageIds, userId });
    });

    // WebRTC signaling
    socket.on('call:offer', ({ targetUserId, offer, callType }) => {
      const targetSocket = onlineUsers.get(targetUserId);
      if (targetSocket) {
        io.to(targetSocket).emit('call:incoming', { from: userId, offer, callType });
      }
    });
    socket.on('call:answer', ({ targetUserId, answer }) => {
      const targetSocket = onlineUsers.get(targetUserId);
      if (targetSocket) io.to(targetSocket).emit('call:answer', { from: userId, answer });
    });
    socket.on('call:ice-candidate', ({ targetUserId, candidate }) => {
      const targetSocket = onlineUsers.get(targetUserId);
      if (targetSocket) io.to(targetSocket).emit('call:ice-candidate', { from: userId, candidate });
    });
    socket.on('call:reject', ({ targetUserId }) => {
      const targetSocket = onlineUsers.get(targetUserId);
      if (targetSocket) io.to(targetSocket).emit('call:reject', { from: userId });
    });
    socket.on('call:end', ({ targetUserId }) => {
      const targetSocket = onlineUsers.get(targetUserId);
      if (targetSocket) io.to(targetSocket).emit('call:end', { from: userId });
    });

    socket.on('disconnect', () => {
      onlineUsers.delete(userId);
      io.emit('user:offline', { userId });
    });
  });
}

module.exports = { registerSocketHandlers };