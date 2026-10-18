const { error } = require('../utils/response');

function errorHandler(err, req, res, _next) {
  console.error('Unhandled error:', err);

  if (err.statusCode) {
    return error(res, err.message, err.statusCode, err.errors, err.stack);
  }

  if (err.name === 'PrismaClientKnownRequestError') {
    if (err.code === 'P2002') {
      return error(res, 'Data sudah ada', 409, null, err.stack);
    }
    return error(res, 'Kesalahan database', 400, null, err.stack);
  }

  if (err.name === 'PrismaClientValidationError') {
    return error(res, 'Data yang dikirim tidak valid', 400, null, err.stack);
  }

  if (err.name === 'JsonWebTokenError') {
    return error(res, 'Token tidak valid', 401, null, err.stack);
  }

  if (err.name === 'TokenExpiredError') {
    return error(res, 'Token sudah kedaluwarsa', 401, null, err.stack);
  }

  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return error(res, 'Ukuran file melebihi batas maksimum 5MB', 413, null, err.stack);
    }
    return error(res, `Upload file gagal: ${err.message}`, 400, null, err.stack);
  }

  return error(res, 'Terjadi kesalahan internal server', 500, null, err.stack);
}

module.exports = errorHandler;
