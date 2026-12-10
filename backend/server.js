const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');

// Import routes
const authRoutes = require('./routes/authRoutes');
const taskRoutes = require('./routes/taskRoutes');
const aiRoutes = require('./routes/aiRoutes');
const workspaceRoutes = require('./routes/workspaceRoutes');

const app = express();

// Connect to MongoDB
connectDB();

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];
const PRODUCTION_ALLOWED_ORIGINS = ['https://kumaran247.github.io'];

const buildAllowedOrigins = () => {
  const configured = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const list = [...PRODUCTION_ALLOWED_ORIGINS, ...configured];
  if (process.env.NODE_ENV !== 'production') {
    list.push(...DEFAULT_DEV_ORIGINS);
  }
  return new Set(list);
};

const corsMiddleware = cors((req, callback) => {
  const origin = req.header('Origin');
  const allowedOrigins = buildAllowedOrigins();

  // Allow non-browser / server-to-server / curl requests that omit Origin
  if (!origin) {
    return callback(null, {
      origin: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: false,
      optionsSuccessStatus: 204,
    });
  }

  const normalizedOrigin = origin.trim().replace(/\/+$/, '');
  if (allowedOrigins.has(normalizedOrigin)) {
    return callback(null, {
      origin: normalizedOrigin,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: false,
      optionsSuccessStatus: 204,
    });
  }

  const err = new Error('CORS origin not allowed');
  err.statusCode = 403;
  err.code = 'CORS_FORBIDDEN';
  return callback(err);
});

app.use(corsMiddleware);
app.options('*', corsMiddleware);

app.use('/api/ai', express.json({ limit: '100kb' }), aiRoutes);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/workspaces', workspaceRoutes);

// Health checks
app.get('/', (req, res) => {
  res.json({ message: 'Task Management API is running' });
});

app.get('/api/health', (req, res) => {
  const dbStates = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const readyState = mongoose.connection.readyState;
  const dbConnected = readyState === 1;
  const aiConfigured = Boolean((process.env.GEMINI_API_KEY || '').trim());

  res.status(200).json({
    status: 'ok',
    service: 'taskflow-ai-backend',
    environment: process.env.NODE_ENV || 'development',
    database: {
      connected: dbConnected,
      readyState,
      status: dbStates[readyState] || 'unknown',
    },
    ai: {
      configured: aiConfigured,
      model: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
    },
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// Consistent JSON error handler for CORS rejections, malformed JSON, or oversized payloads
app.use((err, req, res, next) => {
  if (err?.code === 'CORS_FORBIDDEN') {
    return res.status(403).json({
      code: 'CORS_FORBIDDEN',
      message: 'Origin is not permitted by CORS policy.',
    });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Request payload exceeds the maximum allowed size.',
    });
  }
  if (err instanceof SyntaxError && err?.status === 400 && 'body' in err) {
    return res.status(400).json({
      code: 'INVALID_JSON',
      message: 'Malformed JSON request body.',
    });
  }
  return next(err);
});

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;
