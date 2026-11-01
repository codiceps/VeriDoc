const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { success } = require('../utils/response');
const AppError = require('../utils/AppError');
const { createAuditLog } = require('../utils/auditLogger');

const REFRESH_COOKIE = 'refresh_token';
const REFRESH_PATH = '/api/auth/refresh';

function isMobileClient(req) {
  return String(req.headers['x-client-type'] || '').trim().toLowerCase() === 'mobile';
}

function sanitizeUser(user) {
  const { password, ...rest } = user;
  return rest;
}

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: REFRESH_PATH,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, { path: REFRESH_PATH });
}

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new AppError('Email dan password wajib diisi', 400);
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      await createAuditLog({
        actorId: null,
        action: 'LOGIN_FAILED',
        entityType: 'auth',
        entityId: 'unknown',
        details: { reason: 'Email not found', attempted_email: email },
        ipAddress: req.headers['x-forwarded-for'] || req.ip,
      });
      throw new AppError('Invalid credentials', 401);
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      await createAuditLog({
        actorId: user.id,
        action: 'LOGIN_FAILED',
        entityType: 'auth',
        entityId: user.id,
        details: { reason: 'Invalid password' },
        ipAddress: req.headers['x-forwarded-for'] || req.ip,
      });
      throw new AppError('Invalid credentials', 401);
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    if (isMobileClient(req)) {
      if (user.role !== 'mahasiswa') {
        await createAuditLog({
          actorId: user.id,
          action: 'LOGIN_FAILED',
          entityType: 'auth',
          entityId: user.id,
          details: { reason: 'Mobile login restricted to mahasiswa', role: user.role },
          ipAddress: req.headers['x-forwarded-for'] || req.ip,
        });
        throw new AppError(
          'Aplikasi mobile hanya untuk akun Mahasiswa. Akun BAAK dan Kaprodi harus menggunakan web.',
          403,
        );
      }

      await createAuditLog({
        actorId: user.id,
        action: 'LOGIN_SUCCESS',
        entityType: 'auth',
        entityId: user.id,
        details: { role: user.role, client: 'mobile' },
        ipAddress: req.headers['x-forwarded-for'] || req.ip,
      });

      return success(res, {
        accessToken,
        refreshToken,
        user: sanitizeUser(user),
      }, 'Login berhasil');
    }

    setRefreshCookie(res, refreshToken);

    await createAuditLog({
      actorId: user.id,
      action: 'LOGIN_SUCCESS',
      entityType: 'auth',
      entityId: user.id,
      details: { role: user.role },
      ipAddress: req.headers['x-forwarded-for'] || req.ip,
    });

    return success(res, {
      accessToken,
      user: sanitizeUser(user),
    }, 'Login berhasil');
  } catch (err) {
    next(err);
  }
};

exports.refresh = async (req, res, next) => {
  try {
    const mobile = isMobileClient(req);
    const token = mobile
      ? req.body?.refreshToken
      : (req.cookies?.[REFRESH_COOKIE] || req.body?.refreshToken);

    if (!token) {
      throw new AppError('Refresh token tidak ditemukan', 401);
    }

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      throw new AppError('Refresh token tidak valid atau kedaluwarsa', 401);
    }

    const user = await prisma.user.findUnique({ where: { id: payload.id } });
    if (!user || user.token_version !== payload.token_version) {
      if (!mobile) clearRefreshCookie(res);
      throw new AppError('Refresh token sudah tidak berlaku', 401);
    }

    const accessToken = generateAccessToken(user);

    // Mobile tidak memakai cookie dan tidak memutar refresh token.
    if (mobile) {
      return success(res, { accessToken }, 'Token berhasil diperbarui');
    }

    const refreshToken = generateRefreshToken(user);

    setRefreshCookie(res, refreshToken);

    return success(res, { accessToken }, 'Token berhasil diperbarui');
  } catch (err) {
    next(err);
  }
};

exports.logout = async (req, res, next) => {
  try {
    await prisma.user.update({
      where: { id: req.user.id },
      data: { token_version: { increment: 1 } },
    });

    if (!isMobileClient(req)) clearRefreshCookie(res);

    await createAuditLog({
      actorId: req.user.id,
      action: 'LOGOUT',
      entityType: 'auth',
      entityId: req.user.id,
      details: {},
      ipAddress: req.headers['x-forwarded-for'] || req.ip,
    });

    return success(res, null, 'Logout berhasil');
  } catch (err) {
    next(err);
  }
};

exports.me = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      throw new AppError('User tidak ditemukan', 404);
    }
    return success(res, { user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
};
