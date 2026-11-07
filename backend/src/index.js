const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const config = require('./config');
const healthRouter = require('./routes/health');
const authRouter = require('./routes/auth');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = config.port;

const path = require('path');

const allowedOrigins = config.frontendUrl.split(',').map((o) => o.trim());
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (e.g. curl, mobile apps, server-to-server)
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS: origin '${origin}' not allowed`));
    }
  },
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

app.use('/api', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/verify', require('./routes/verify'));
app.use('/api/applications', require('./routes/application'));
app.use('/api/baak/applications', require('./routes/baak'));
app.use('/api/baak', require('./routes/baak'));
app.use('/api/kaprodi/applications', require('./routes/kaprodi'));
app.use('/api/kaprodi', require('./routes/kaprodi'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/device-tokens', require('./routes/deviceTokens'));

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route tidak ditemukan',
    errors: ['Method atau endpoint yang diminta tidak tersedia'],
  });
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`VeriDoc backend running on port ${PORT}`);
});
