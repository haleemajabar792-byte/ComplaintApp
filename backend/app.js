/**
 * Express Application Setup (Exported for server.js, Passenger, and Jest/Supertest)
 */
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const config = require('./config/env');
const { checkConnection } = require('./config/db');
const logger = require('./utils/logger');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const complaintRoutes = require('./routes/complaints');
const adminRoutes = require('./routes/admin');
const feedbackRoutes = require('./routes/feedback');
const notificationRoutes = require('./routes/notifications');
const metaRoutes = require('./routes/meta');

const app = express();

// Trust GoDaddy / reverse-proxy headers for accurate IP & HTTPS detection
app.set('trust proxy', config.trustProxy);

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Enforce HTTPS in production when enabled
if (config.isProduction && config.enforceHttps) {
  app.use((req, res, next) => {
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    if (!isHttps) {
      return res.status(403).json({
        success: false,
        message: 'HTTPS is required in production.',
      });
    }
    return next();
  });
}

// Strict CORS configuration
const corsOptions = {
  origin: (origin, callback) => {
    // Allow native mobile requests (Expo Go / Postman / server-to-server) without Origin header
    if (!origin) return callback(null, true);

    if (!config.isProduction) {
      return callback(null, true);
    }

    if (config.corsOrigins.includes('*') || config.corsOrigins.includes(origin)) {
      return callback(null, true);
    }

    // Allow Expo tunnel / exp:// origins when explicitly allowed via wildcard pattern
    if (config.corsOrigins.some((allowed) => allowed.endsWith('*') && origin.startsWith(allowed.slice(0, -1)))) {
      return callback(null, true);
    }

    return callback(new Error('CORS policy: Origin not allowed'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));

// Body parsing
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Request logging
if (!config.isTest) {
  app.use(
    morgan(config.isProduction ? 'combined' : 'dev', {
      stream: { write: (msg) => logger.info(msg.trim()) },
    })
  );
}

// Serve uploaded evidence attachments safely
app.use(
  '/uploads',
  (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  },
  express.static(config.upload.dir)
);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    name: 'InstiSolve Complaint Management System API',
    version: '2.0.0',
    apiPrefix: config.apiPrefix,
    status: 'online',
  });
});

// Health check with live DB ping (SELECT 1)
async function healthHandler(req, res) {
  try {
    await checkConnection();
    return res.status(200).json({
      success: true,
      status: 'ok',
      db: 'connected',
      database: 'connected',
      environment: config.env,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    logger.error('Health check database failure', { error: err.message });
    return res.status(503).json({
      success: false,
      status: 'degraded',
      db: 'disconnected',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }
}

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);
app.get('/api/v1/health', healthHandler);

// Rate limiting for API routes
app.use('/api', apiLimiter);

// Versioned API v1 routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/complaints', complaintRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/feedback', feedbackRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1', metaRoutes);

// 404 & centralized error handler
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
