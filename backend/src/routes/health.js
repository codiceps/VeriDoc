const { Router } = require('express');
const { getHealth, getError } = require('../controllers/healthController');

const router = Router();

router.get('/health', getHealth);
router.get('/error', getError);

module.exports = router;
