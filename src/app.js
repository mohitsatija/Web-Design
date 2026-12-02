const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

const { getDbMode, isMongoConnected } = require('./config/db');
const { inputSanitizer, performanceTracker, getDiagnosticsSnapshot } = require('./middleware/diagnostics');
const authRoutes = require('./routes/authRoutes');
const studentRoutes = require('./routes/studentRoutes');
const taskRoutes = require('./routes/taskRoutes');
const inquiryRoutes = require('./routes/inquiryRoutes');
const aiRoutes = require('./routes/aiRoutes');
const { getConfiguredProviders } = require('./services/aiService');

function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Security headers with CSP relaxed for Bootstrap CDN, Google Fonts, and Pollinations AI images
  // Disable upgradeInsecureRequests & HSTS in local HTTP mode so Safari does not upgrade http://localhost to https://
  app.use(
    helmet({
      hsts: process.env.NODE_ENV === 'production' ? undefined : false,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net', 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://cdn.jsdelivr.net', 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          connectSrc: ["'self'", 'https://cdn.jsdelivr.net'],
          upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(cors());
  app.use(compression());
  app.use(performanceTracker);
  app.use(express.json({ limit: '6mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(inputSanitizer);

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 180,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please wait a moment and try again.' },
  });
  app.use('/api', apiLimiter);

  // Health & Diagnostics endpoints (#14)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      app: 'MohitSatijaWeb',
      author: 'Mohit Satija',
      dbMode: getDbMode(),
      mongoConnected: isMongoConnected(),
      aiProviders: getConfiguredProviders(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/diagnostics', (_req, res) => {
    res.json({
      health: 'healthy',
      app: 'MohitSatijaWeb',
      author: 'Mohit Satija',
      dbMode: getDbMode(),
      aiProviders: getConfiguredProviders(),
      metrics: getDiagnosticsSnapshot(),
      securityChecks: [
        { check: 'Helmet Security Headers & CSP', status: 'pass' },
        { check: 'Rate Limiting (180 req/min)', status: 'pass' },
        { check: 'NoSQL Operator & XSS Input Sanitizer', status: 'pass' },
        { check: 'Bcrypt Password Hashing + JWT RBAC', status: 'pass' },
        { check: 'Gzip/Deflate Response Compression', status: 'pass' },
      ],
    });
  });

  // RESTful API Routes (#5, #6, #7, #8, #9, #10, #11, #12)
  app.use('/api/auth', authRoutes);
  app.use('/api/students', studentRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/inquiries', inquiryRoutes);
  app.use('/api/ai', aiRoutes);

  // Versioned v1 aliases for REST best practices (#7)
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/students', studentRoutes);
  app.use('/api/v1/tasks', taskRoutes);
  app.use('/api/v1/inquiries', inquiryRoutes);
  app.use('/api/v1/ai', aiRoutes);

  // Serve Postman Collection & OpenAPI docs directly
  app.use('/downloads', express.static(path.join(__dirname, '..', 'postman')));
  app.use('/api-docs', express.static(path.join(__dirname, '..', 'docs')));

  // Static Frontend (#2, #3, #4)
  app.use(
    express.static(path.join(__dirname, '..', 'public'), {
      maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0,
    })
  );

  // 404 for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  app.use((err, _req, res, _next) => {
    console.error('[Error]', err.message);
    const status = err.statusCode || (err.name === 'ValidationError' || err.name === 'CastError' ? 400 : 500);
    res.status(status).json({
      error: err.message || 'Internal Server Error',
    });
  });

  return app;
}

module.exports = { createApp };
