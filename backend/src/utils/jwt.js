const jwt = require('jsonwebtoken');
const config = require('../config');

const ACCESS_EXPIRY = '15m';
const REFRESH_EXPIRY = '7d';

function generateAccessToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, token_version: user.token_version },
    config.jwtSecret,
    { expiresIn: ACCESS_EXPIRY },
  );
}

function generateRefreshToken(user) {
  return jwt.sign(
    { id: user.id, token_version: user.token_version },
    config.jwtRefreshSecret,
    { expiresIn: REFRESH_EXPIRY },
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, config.jwtSecret);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, config.jwtRefreshSecret);
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
};
