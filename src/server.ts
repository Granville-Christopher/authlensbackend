import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import morgan from 'morgan';
import apiRoutes from './routes/api';
import authRoutes from './routes/auth';
import { apiLimiter } from './middleware/rateLimiter';
import { EnvValidator } from './utils/envValidator';
import { logger } from './utils/logger';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { setupSwagger } from './config/swagger';
import { connectDatabase } from './config/database';

// Validate environment variables
const envValidation = EnvValidator.validate();
if (!envValidation.valid) {
  logger.error('Environment validation failed:', { errors: envValidation.errors });
  envValidation.errors.forEach((error) => logger.error(`  - ${error}`));
  process.exit(1);
}

const app = express();
const PORT = parseInt(EnvValidator.get('PORT', '3001'), 10);

// Trust proxy - required for Railway and rate limiting
app.set('trust proxy', true);

// Connect to MongoDB
connectDatabase().catch((error) => {
  logger.error('Failed to connect to database:', { error });
  process.exit(1);
});

// Security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  crossOriginEmbedderPolicy: false, // Allow CORS with credentials
}));

// Request logging middleware
const isDevelopment = process.env.NODE_ENV === 'development';
app.use(morgan(isDevelopment ? 'dev' : 'combined', {
  stream: {
    write: (message: string) => {
      logger.info(message.trim());
    },
  },
}));

// Middleware
// CORS configuration - allow credentials for cross-origin requests
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like server-to-server requests, mobile apps, or curl)
    // This is needed for AuthLens tool which makes server-to-server requests
    if (!origin) {
      return callback(null, true);
    }
    
    const allowedOrigins = [
      process.env.FRONTEND_URL,
      'http://localhost:5173',
      'https://authlens-production.up.railway.app',
      'https://authlens.app', // Allow AuthLens tool origin
    ].filter(Boolean);
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      // In production, allow requests from any origin for testing purposes
      // In a real production app, you'd want to restrict this
      // But for AuthLens tool compatibility, we allow all origins
      callback(null, true);
    }
  },
  credentials: true, // Required for cookies in cross-origin requests
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Origin'],
  exposedHeaders: ['Set-Cookie'], // Expose Set-Cookie header
}));
app.use(express.json({ limit: '10mb' })); // Request body size limit
app.use(cookieParser());
app.use(apiLimiter); // Apply rate limiting to all routes

// Routes
logger.info('Registering routes...');
try {
  if (!authRoutes) {
    throw new Error('authRoutes is undefined');
  }
  if (!apiRoutes) {
    throw new Error('apiRoutes is undefined');
  }
  app.use('/api/auth', authRoutes);
  logger.info('Auth routes registered at /api/auth', { 
    hasRouter: !!authRoutes,
    routerType: typeof authRoutes 
  });
  app.use('/api', apiRoutes);
  logger.info('API routes registered at /api', { 
    hasRouter: !!apiRoutes,
    routerType: typeof apiRoutes 
  });
} catch (error) {
  logger.error('Failed to register routes:', { error });
  process.exit(1);
}

// API Documentation
setupSwagger(app);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Debug endpoint to list registered routes
app.get('/debug/routes', (_req, res) => {
  const routes: string[] = [];
  try {
    if (app._router && app._router.stack) {
      app._router.stack.forEach((middleware: any) => {
        if (middleware.route) {
          // Direct route
          const methods = Object.keys(middleware.route.methods).join(', ').toUpperCase();
          routes.push(`${methods} ${middleware.route.path}`);
        } else if (middleware.name === 'router') {
          // Router middleware
          if (middleware.regexp && middleware.handle && middleware.handle.stack) {
            const basePath = middleware.regexp.source
              .replace('\\/?', '')
              .replace('(?=\\/|$)', '')
              .replace(/\\\//g, '/')
              .replace(/\^/g, '')
              .replace(/\$/g, '');
            middleware.handle.stack.forEach((handler: any) => {
              if (handler.route) {
                const methods = Object.keys(handler.route.methods).join(', ').toUpperCase();
                routes.push(`${methods} ${basePath}${handler.route.path}`);
              }
            });
          }
        }
      });
    }
    res.json({ 
      routes, 
      total: routes.length,
      authRoutesRegistered: !!authRoutes,
      apiRoutesRegistered: !!apiRoutes
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get routes', message: error instanceof Error ? error.message : 'Unknown error' });
  }
});

// 404 handler (must be after all routes)
app.use(notFoundHandler);

// Global error handler (must be last)
app.use(errorHandler);

const server = app.listen(PORT, '0.0.0.0', () => {
  logger.info(`AuthLens backend server running on port ${PORT}`, {
    port: PORT,
    env: process.env.NODE_ENV || 'development',
  });
});

// Handle graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});
