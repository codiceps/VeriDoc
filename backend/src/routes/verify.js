const express = require('express');
const router = express.Router();
const verifyController = require('../controllers/verifyController');
const rateLimit = require('express-rate-limit');

// Rate Limiter: max 200 requests per minute per IP (diperbesar agar load testing / benchmark 30-50 request lancar)
const verifyLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, 
  max: 200,
  message: {
    success: false,
    message: 'Terlalu banyak permintaan verifikasi dari IP ini, coba lagi dalam 1 menit'
  }
});

router.get('/:documentId', verifyLimiter, verifyController.verifyDocument);
router.get('/:documentId/pdf', verifyLimiter, verifyController.viewPdf);
router.get('/:documentId/download', verifyLimiter, verifyController.downloadPdf);

module.exports = router;
