const express = require('express');
const router = express.Router();
const kaprodiController = require('../controllers/kaprodiController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.use(authorize('kaprodi'));

router.get('/', kaprodiController.listPendingTTD);
router.post('/:id/approve', kaprodiController.approve);
router.post('/:id/reject', kaprodiController.reject);

module.exports = router;
