const { body, validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const messages = errors.array().map((e) => e.msg);
    throw new AppError('Validasi gagal', 400, messages);
  }
  next();
};

const validateBaakVerify = [
  body('action')
    .isIn(['forward', 'reject'])
    .withMessage('Action tidak valid (harus forward atau reject)'),
  body('reason')
    .if(body('action').equals('reject'))
    .notEmpty()
    .withMessage('Alasan penolakan wajib diisi bila action adalah reject')
    .isString()
    .withMessage('Alasan penolakan harus berupa teks')
    .trim(),
  validate
];

const validateKaprodiReject = [
  body('reason')
    .notEmpty()
    .withMessage('Alasan penolakan wajib diisi')
    .isString()
    .withMessage('Alasan penolakan harus berupa teks')
    .trim(),
  validate
];

module.exports = {
  validateBaakVerify,
  validateKaprodiReject
};
