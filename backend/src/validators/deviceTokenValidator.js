const { body, validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

const TOKEN_PATTERN = /^ExponentPushToken\[[^\]]+\]$/;

function finalize(req, _res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const messages = errors.array().map((e) => e.msg);
    throw new AppError(messages[0], 400, messages);
  }
  next();
}

const tokenField = body('token')
  .exists({ checkFalsy: true })
  .withMessage('Token perangkat wajib diisi')
  .bail()
  .isString()
  .withMessage('Token perangkat harus berupa teks')
  .bail()
  .trim()
  .matches(TOKEN_PATTERN)
  .withMessage('Token perangkat harus berformat ExponentPushToken[...]');

const platformField = body('platform')
  .optional({ values: 'falsy' })
  .isString()
  .withMessage('Platform harus berupa teks')
  .bail()
  .trim()
  .isIn(['android'])
  .withMessage('Platform hanya mendukung android');

const validateRegisterDeviceToken = [tokenField, platformField, finalize];
const validateRemoveDeviceToken = [tokenField, finalize];

module.exports = { validateRegisterDeviceToken, validateRemoveDeviceToken, TOKEN_PATTERN };
