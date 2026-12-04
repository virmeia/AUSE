// backend/src/server.js
const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

if (!process.env.JWT_SECRET) {
  console.error('❌ FATAL: JWT_SECRET environment variable is not set.');
  if (process.env.NODE_ENV === 'production') {
    process.exit(1);
  }
}

// Initialize DB connection & schema verification
const pool = require('./config/db');
const { isCloudinaryConfigured } = require('./middleware/uploadMiddleware');

// Import Routes
const authRoutes = require('./routes/authRoutes');
const requestRoutes = require('./routes/requestRoutes');
const adminRoutes = require('./routes/adminRoutes');
const inquiryRoutes = require('./routes/inquiryRoutes');
const technicianRoutes = require('./routes/technicianRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const applianceRoutes = require('./routes/applianceRoutes');
const serviceRoutes = require('./routes/serviceRoutes');

const app = express();

// Trust reverse proxy (Render, Railway, etc.) for accurate IP rate limiting
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// CORS configuration (allowlist via CLIENT_URL in production, open in local dev if unset)
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.length === 0) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error('CORS policy: Origin not allowed.'));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// Serve local uploaded appliance images statically (fallback when Cloudinary is not configured)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Health check route (verifies both API & MySQL connectivity)
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'OK',
      message: 'AUSE API is running',
      database: 'connected',
      storage: isCloudinaryConfigured ? 'cloudinary' : 'local',
    });
  } catch (err) {
    res.status(503).json({
      status: 'ERROR',
      message: 'Database connection unavailable',
      database: 'disconnected',
      storage: isCloudinaryConfigured ? 'cloudinary' : 'local',
    });
  }
});

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/inquiries', inquiryRoutes);
app.use('/api/technician', technicianRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/appliances', applianceRoutes);
app.use('/api/services', serviceRoutes);

// Global error handler (including Multer upload errors)
app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'Uploaded image must be smaller than 5MB.' });
  }
  if (err.message && err.message.startsWith('Only image files')) {
    return res.status(400).json({ message: err.message });
  }
  if (err.message && err.message.startsWith('CORS policy:')) {
    return res.status(403).json({ message: err.message });
  }
  console.error(err.stack);
  res.status(err.status || 500).json({ message: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT} (storage: ${isCloudinaryConfigured ? 'Cloudinary' : 'Local disk'})`);
});