import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

export interface ApiError extends Error {
  statusCode?: number;
  code?: string;
}

/**
 * Standardized error response format
 */
export interface ErrorResponse {
  error: string;
  message?: string;
  code?: string;
  details?: unknown;
}

/**
 * Custom error class for API errors
 */
export class AppError extends Error implements ApiError {
  statusCode: number;
  code?: string;
  details?: unknown;

  constructor(message: string, statusCode: number = 500, code?: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Global error handler middleware
 */
export const errorHandler = (
  err: ApiError | Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Log error
  logger.error('Error occurred:', {
    error: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    statusCode: 'statusCode' in err ? err.statusCode : 500,
  });

  // Determine status code
  const statusCode = 'statusCode' in err && err.statusCode ? err.statusCode : 500;

  // Prepare error response
  const errorResponse: ErrorResponse = {
    error: err.message || 'Internal server error',
  };

  // Add code if available
  if ('code' in err && err.code) {
    errorResponse.code = err.code;
  }

  // Add details if available (only in development)
  if (process.env.NODE_ENV === 'development' && 'details' in err && err.details) {
    errorResponse.details = err.details;
  }

  // Don't expose internal errors in production
  if (statusCode === 500 && process.env.NODE_ENV !== 'development') {
    errorResponse.error = 'Internal server error';
  }

  res.status(statusCode).json(errorResponse);
};

/**
 * 404 handler
 */
export const notFoundHandler = (req: Request, res: Response, next: NextFunction): void => {
  const error = new AppError(`Route ${req.originalUrl} not found`, 404, 'NOT_FOUND');
  next(error);
};
