const prisma = require('../config/prisma');
const { success } = require('../utils/response');
const AppError = require('../utils/AppError');

exports.register = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const token = req.body.token;
    const platform = req.body.platform || 'android';

    // Upsert by token: token Expo bersifat unik per perangkat, jadi jika token
    // sudah terdaftar milik user lain, kepemilikannya dipindahkan ke user ini.
    const deviceToken = await prisma.deviceToken.upsert({
      where: { token },
      create: { user_id: userId, token, platform },
      update: { user_id: userId, platform },
    });

    return success(res, {
      id: deviceToken.id,
      token: deviceToken.token,
      platform: deviceToken.platform,
      created_at: deviceToken.created_at,
      updated_at: deviceToken.updated_at,
    }, 'Token perangkat berhasil didaftarkan');
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const { count } = await prisma.deviceToken.deleteMany({
      where: { token: req.body.token, user_id: req.user.id },
    });

    if (count === 0) {
      throw new AppError('Token perangkat tidak ditemukan', 404);
    }

    return success(res, null, 'Token perangkat berhasil dihapus');
  } catch (err) {
    next(err);
  }
};
