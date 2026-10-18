const express = require('express');
const router = express.Router();
const notificationService = require('../services/notificationService');
const { authenticate } = require('../middleware/auth');
const { success } = require('../utils/response');

// GET /api/notifications/stream-token
// Generates a short-lived token for opening an SSE connection.
// Requires standard Bearer token authentication.
router.get('/stream-token', authenticate, (req, res) => {
  const token = notificationService.generateStreamToken(req.user.id, req.user.role);
  return success(res, { token });
});

// GET /api/notifications/stream
// Opens the SSE connection. Accepts short-lived token in query params.
router.get('/stream', (req, res) => {
  const { token } = req.query;

  if (!token) {
    return res.status(401).json({ success: false, message: 'Token is required' });
  }

  const userData = notificationService.validateAndConsumeToken(token);
  if (!userData) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }

  const { userId, role } = userData;

  // Set SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
  });

  // Send an initial heartbeat/connected message to establish the connection
  res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })}\n\n`);

  notificationService.addClient(userId, role, res);

  req.on('close', () => {
    notificationService.removeClient(userId, res);
  });
});

module.exports = router;
