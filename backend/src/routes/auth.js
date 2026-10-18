const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, 
  max: 10,
  message: {
    success: false,
    message: 'Terlalu banyak percobaan login dari IP ini, coba lagi dalam 1 menit'
  }
});

router.post('/login', loginLimiter, authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);

module.exports = router;
