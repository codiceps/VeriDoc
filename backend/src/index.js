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

app.use(cors({ origin: config.frontendUrl, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use('/api', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/verify', require('./routes/verify'));
app.use('/api/applications', require('./routes/application'));
app.use('/api/baak/applications', require('./routes/baak'));
app.use('/api/kaprodi/applications', require('./routes/kaprodi'));
app.use('/api/notifications', require('./routes/notifications'));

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
