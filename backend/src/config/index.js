require('dotenv').config();

const REQUIRED_ENV = [
  'DATABASE_URL',
  'JWT_SECRET',
  'ENCRYPTION_KEY',
  'JWT_REFRESH_SECRET',
];

const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(`❌ Environment variables wajib tidak terisi: ${missing.join(', ')}`);
  console.error('   Pastikan semua variabel sudah diisi di file .env');
  process.exit(1);
}

module.exports = {
  port: process.env.PORT || 3001,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  encryptionKey: process.env.ENCRYPTION_KEY,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
};
