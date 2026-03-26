import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number,
    public code: string = 'APP_ERROR',
    public details?: any
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  // Log all errors for debugging
  console.error('Error occurred:', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    timestamp: new Date().toISOString()
  });

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details
      }
    });
    return;
  }

  // Handle Zod validation errors
  if (err instanceof ZodError) {
    // Format Zod errors for better readability
    const formattedErrors = err.errors.map(error => ({
      field: error.path.join('.'),
      message: error.message,
      value: (error as any).received
    }));

    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation error',
        details: formattedErrors
      }
    });
    return;
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_TOKEN',
        message: 'Invalid token'
      }
    });
    return;
  }

  if (err.name === 'TokenExpiredError') {
    res.status(401).json({
      success: false,
      error: {
        code: 'TOKEN_EXPIRED',
        message: 'Token has expired'
      }
    });
    return;
  }

  // Handle database errors
  if (err.name === 'DatabaseError' || err.name === 'PostgresError') {
    const dbError = err as any;
    if (dbError.code === '23505') {
      // Unique constraint violation
      res.status(400).json({
        success: false,
        error: {
          code: 'DUPLICATE_RECORD',
          message: 'A record with this value already exists'
        }
      });
      return;
    }
    if (dbError.code === '23503') {
      // Foreign key violation
      res.status(400).json({
        success: false,
        error: {
          code: 'FOREIGN_KEY_VIOLATION',
          message: 'Invalid reference to another record'
        }
      });
      return;
    }
  }

  // Handle database connection errors
  if (err.name === 'SequelizeConnectionError' || err.name === 'ConnectionError') {
    res.status(503).json({
      success: false,
      error: {
        code: 'DATABASE_CONNECTION_ERROR',
        message: 'Database connection error'
      }
    });
    return;
  }

  // Handle file upload errors
  if (err.name === 'MulterError') {
    res.status(400).json({
      success: false,
      error: {
        code: 'FILE_UPLOAD_ERROR',
        message: err.message
      }
    });
    return;
  }

  // Handle unexpected errors
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: process.env.NODE_ENV === 'production' 
        ? 'An unexpected error occurred' 
        : err.message
    }
  });
};