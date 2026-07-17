const prisma = require('../config/prisma');

exports.getHealth = async (req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', db: 'connected', message: 'Hot reload tested' });
  } catch (err) {
    next(err);
  }
};
