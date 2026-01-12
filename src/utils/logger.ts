import winston from 'winston';
import { LogSanitizer } from './logSanitizer';

const isDevelopment = process.env.NODE_ENV === 'development';

/**
 * Custom format to sanitize log data
 */
const sanitizeFormat = winston.format((info) => {
  // Sanitize all string values in the log entry
  if (info.message && typeof info.message === 'string') {
    info.message = LogSanitizer.sanitize(info.message);
  }

  // Sanitize metadata
  if (info[Symbol.for('splat')]) {
    const splat = info[Symbol.for('splat')] as unknown[];
    info[Symbol.for('splat')] = splat.map(item => {
      if (typeof item === 'object' && item !== null) {
        const sanitized = LogSanitizer.sanitizeObject(item) as Record<string, unknown>;
        return LogSanitizer.maskSensitive(sanitized);
      }
      return LogSanitizer.sanitize(String(item));
    });
  }

  // Sanitize any additional metadata
  Object.keys(info).forEach(key => {
    if (key !== 'level' && key !== 'timestamp' && key !== 'service' && key !== 'message') {
      if (typeof info[key] === 'string') {
        info[key] = LogSanitizer.sanitize(info[key]);
      } else if (typeof info[key] === 'object' && info[key] !== null) {
        const sanitized = LogSanitizer.sanitizeObject(info[key]) as Record<string, unknown>;
        info[key] = LogSanitizer.maskSensitive(sanitized);
      }
    }
  });

  return info;
});

/**
 * Logger configuration using Winston with log injection protection
 */
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (isDevelopment ? 'debug' : 'info'),
  format: winston.format.combine(
    sanitizeFormat(),
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.splat(),
    winston.format.json()
  ),
  defaultMeta: { service: 'authlens-backend' },
  transports: [
    // In production, log to console (Railway/cloud platforms handle log collection)
    // Only use file transports in development
    ...(isDevelopment ? [
      // Write all logs with importance level of `error` or less to `error.log`
      new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
      // Write all logs with importance level of `info` or less to `combined.log`
      new winston.transports.File({ filename: 'logs/combined.log' }),
    ] : []),
    // Always log to console
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    }),
  ],
  exceptionHandlers: [
    ...(isDevelopment ? [
      new winston.transports.File({ filename: 'logs/exceptions.log' }),
    ] : []),
    new winston.transports.Console(),
  ],
  rejectionHandlers: [
    ...(isDevelopment ? [
      new winston.transports.File({ filename: 'logs/rejections.log' }),
    ] : []),
    new winston.transports.Console(),
  ],
});
