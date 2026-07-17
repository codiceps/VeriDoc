const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../config/multer');
const { validateJenisSurat, validateDataFields } = require('../validators/applicationValidator');
const applicationController = require('../controllers/applicationController');

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize('mahasiswa'),
  upload.array('syarat'),
  validateJenisSurat,
  validateDataFields,
  applicationController.create,
);

router.get('/', authorize('mahasiswa'), applicationController.list);
router.get('/:id', authorize('mahasiswa'), applicationController.detail);
router.get('/:id/download', authorize('mahasiswa'), applicationController.download);
router.get('/:id/files/:filename', applicationController.getFile);

module.exports = router;
