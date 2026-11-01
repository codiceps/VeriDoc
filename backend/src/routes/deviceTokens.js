const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const {
  validateRegisterDeviceToken,
  validateRemoveDeviceToken,
} = require('../validators/deviceTokenValidator');
const deviceTokenController = require('../controllers/deviceTokenController');

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize('mahasiswa'),
  validateRegisterDeviceToken,
  deviceTokenController.register,
);

router.delete(
  '/',
  authorize('mahasiswa'),
  validateRemoveDeviceToken,
  deviceTokenController.remove,
);

module.exports = router;
