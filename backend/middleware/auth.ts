/**
 * Backend Authentication Middleware
 *
 * This file contains Express.js middleware for protecting backend routes.
 * Do NOT confuse this with frontend route protection (ProtectedRoute component).
 *
 * Backend (Express) route protection:
 * ✅ CORRECT:
 * import { authenticateJWT } from '../middleware/auth';
 * router.post('/api/protected', authenticateJWT, handler);
 *
 * ❌ INCORRECT:
 * router.post('/api/protected', requireAuth, handler);     // Don't use this name
 * router.post('/api/protected', authenticate, handler);    // Don't use this name
 * router.post('/api/protected', authenticateJWT());       // Don't call as function
 *
 * Note: While the frontend's ProtectedRoute component uses a prop named 'requireAuth',
 * this is completely separate from backend middleware. They serve different purposes:
 * - Backend (this file): Protects API endpoints using JWT validation
 * - Frontend (ProtectedRoute): Controls React component rendering based on auth state
 */

import { Request, Response, NextFunction } from 'express';
import passport from 'passport';
import { AUTH_ERRORS } from '../config/constants';
import { AppError } from './errorHandler';
import { User } from '../db/schema';

export interface AuthRequest extends Request {
  user?: User;
}

// Middleware for routes that require authentication
export function authenticateJWT(
  req: Request,
  res: Response,
  next: NextFunction
) {
  passport.authenticate(
    'jwt',
    { session: false },
    (err: any, user: any, info: any) => {
      if (err) {
        console.error('JWT authentication error:', err);
        return next(err);
      }

      if (!user) {
        const errorMessage = info?.message || AUTH_ERRORS.UNAUTHORIZED;
        return next(new AppError(errorMessage, 401, 'UNAUTHORIZED'));
      }

      // Check if user is banned
      if (user.isBanned) {
        return next(new AppError('Account is banned', 403, 'BANNED_ACCOUNT'));
      }

      // Set user on request
      (req as AuthRequest).user = user;
      next();
    }
  )(req, res, next);
}

// Middleware for login and signup
export function authenticateLocal(
  req: Request,
  res: Response,
  next: NextFunction
) {
  passport.authenticate(
    'local',
    { session: false },
    (err: any, user: any, info: any) => {
      if (err) {
        console.error('Local authentication error:', err);
        return next(err);
      }

      if (!user) {
        const errorMessage = info?.message || AUTH_ERRORS.INVALID_CREDENTIALS;
        return next(new AppError(errorMessage, 401, 'INVALID_CREDENTIALS'));
      }

      // Check if user is banned
      if (user.isBanned) {
        return next(new AppError('Account is banned', 403, 'BANNED_ACCOUNT'));
      }

      // Set user on request
      (req as AuthRequest).user = user;
      next();
    }
  )(req, res, next);
}

// Middleware for routes that require admin privileges
export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authReq = req as AuthRequest;
  
  if (!authReq.user) {
    return next(new AppError(AUTH_ERRORS.UNAUTHORIZED, 401, 'UNAUTHORIZED'));
  }

  if (authReq.user.role !== 'admin') {
    return next(new AppError('Admin privileges required', 403, 'INSUFFICIENT_PERMISSIONS'));
  }

  next();
}

// Middleware for routes that require user to be the owner of the resource
export function requireOwner(
  resourceUserIdField: string = 'userId'
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const authReq = req as AuthRequest;
    
    if (!authReq.user) {
      return next(new AppError(AUTH_ERRORS.UNAUTHORIZED, 401, 'UNAUTHORIZED'));
    }

    const resourceUserId = req.params[resourceUserIdField] || req.body[resourceUserIdField];
    
    if (!resourceUserId) {
      return next(new AppError('Resource user ID not found', 400, 'MISSING_RESOURCE_ID'));
    }

    // Allow admins or resource owners
    if (authReq.user.role === 'admin' || authReq.user.id === resourceUserId) {
      return next();
    }

    return next(new AppError('You do not have permission to access this resource', 403, 'INSUFFICIENT_PERMISSIONS'));
  };
}
