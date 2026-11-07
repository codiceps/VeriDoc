const express = require('express');
const router = express.Router();
const baakController = require('../controllers/baakController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateBaakVerify } = require('../validators/actionValidator');

router.use(authenticate);
router.use(authorize('baak'));

router.get('/', baakController.listPending);
router.get('/students', baakController.listStudents);
router.post('/bulk-verify', baakController.bulkVerify);
router.get('/:id', baakController.detail);
router.post('/:id/verify', validateBaakVerify, baakController.verify);

module.exports = router;
