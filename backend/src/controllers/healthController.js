const { success } = require('../utils/response');
const prisma = require('../config/prisma');

exports.getHealth = async (req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return success(res, { status: 'ok', db: 'connected' }, 'Service is healthy');
  } catch (error) {
    next(error);
  }
};

exports.getError = (req, res, next) => {
  throw new Error('This is a simulated 500 error for testing stack trace visibility');
};
