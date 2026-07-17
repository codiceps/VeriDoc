const express = require('express');
const router = express.Router();
const baakController = require('../controllers/baakController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.use(authorize('baak'));

router.get('/', baakController.listPending);
router.get('/:id', baakController.detail);
router.post('/:id/verify', baakController.verify);

module.exports = router;
