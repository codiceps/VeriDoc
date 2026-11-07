const express = require('express');
const router = express.Router();
const kaprodiController = require('../controllers/kaprodiController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateKaprodiReject } = require('../validators/actionValidator');

router.use(authenticate);
router.use(authorize('kaprodi'));

router.get('/students', kaprodiController.listStudents);
router.get('/certificate', kaprodiController.getCertificate);
router.post('/bulk-approve', kaprodiController.bulkApprove);
router.post('/bulk-reject', kaprodiController.bulkReject);

router.get('/', kaprodiController.listPendingTTD);
router.get('/:id', kaprodiController.detail);
router.post('/:id/approve', kaprodiController.approve);
router.post('/:id/reject', validateKaprodiReject, kaprodiController.reject);

module.exports = router;
