function success(res, data = null, message = 'Berhasil', statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

function error(res, message = 'Terjadi kesalahan', statusCode = 500, errors = null, stack = null) {
  const body = { success: false, message };
  if (errors) {
    body.errors = Array.isArray(errors) ? errors : [errors];
  }
  if (stack && process.env.NODE_ENV !== 'production') {
    body.stack = stack;
  }
  return res.status(statusCode).json(body);
}

module.exports = { success, error };
