import uploadRoutes from './routes/upload';
import authRoutes from './routes/auth';
import productRoutes from './routes/products';
import messageRoutes from './routes/messages';
import reportRoutes from './routes/reports';
import adminRoutes from './routes/admin';
import 'dotenv/config';
import express, { ErrorRequestHandler, Request, Response, NextFunction } from 'express';
import path from 'path';
import passport from './config/passport';
import cors from 'cors';

import { SERVER_CONFIG } from './config/constants';
import { errorHandler } from './middleware/errorHandler';

const app = express();

/**
 * Request Logger Middleware
 */
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  const { method, url, headers } = req;
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const { statusCode, statusMessage } = res;
    const userAgent = headers['user-agent'] || '';
    
    console.log(`[${new Date().toISOString()}] ${method} ${url} ${statusCode} ${statusMessage} ${duration}ms ${userAgent}`);
  });
  
  next();
});

/**
 * CORS Middleware
 */
const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  credentials: true,
  maxAge: 86400, // 24 hours
  preflightContinue: false,
  optionsSuccessStatus: 204
};

app.use(cors(corsOptions));

/**
 * Security Headers Middleware
 */
app.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

/**
 * Static Files
 */
const REACT_BUILD_FOLDER = path.join(__dirname, '..', 'frontend', 'dist');

// Check if build folder exists
const isBuildFolderExist = require('fs').existsSync(REACT_BUILD_FOLDER);

if (isBuildFolderExist) {
  // Main static files
  app.use(
    express.static(REACT_BUILD_FOLDER, {
      maxAge: process.env.NODE_ENV === 'production' ? '7d' : '0',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          // HTML files should not be cached
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        } else if (filePath.endsWith('.css') || filePath.endsWith('.js') || filePath.endsWith('.json') || filePath.endsWith('.ico')) {
          // Static assets can be cached in production
          if (process.env.NODE_ENV === 'production') {
            res.setHeader('Cache-Control', 'public, max-age=604800'); // 7 days
          } else {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          }
        }
      },
    })
  );

  // Assets folder
  app.use(
    '/assets',
    express.static(path.join(REACT_BUILD_FOLDER, 'assets'), {
      maxAge: process.env.NODE_ENV === 'production' ? '7d' : '0',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.css') || filePath.endsWith('.js')) {
          if (process.env.NODE_ENV === 'production') {
            res.setHeader('Cache-Control', 'public, max-age=604800'); // 7 days
          } else {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          }
        }
      },
    })
  );
} else {
  console.warn('Frontend build folder not found. Skipping static file serving.');
}

/**
 * Body Parsing Middleware
 */
app.use(express.json({
  limit: '10mb' // Increase limit for file uploads
}));
app.use(express.urlencoded({ 
  extended: true,
  limit: '10mb' // Increase limit for form data
}));

/**
 * Passport Middleware
 */
app.use(passport.initialize());

/**
 * Health Check Route
 */
app.get('/health', (req: Request, res: Response) => {
  res.json({ 
    success: true, 
    timestamp: new Date().toISOString(),
    service: 'campus-secondhand-platform',
    status: 'healthy'
  });
});

/**
 * API Routes
 */
app.use('/api/auth', authRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/products', productRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

/**
 * Public announcements route
 */
import { AnnouncementRepository } from './repositories/announcements';
const announcementRepo = new AnnouncementRepository();
app.get('/api/announcements', async (_req, res, next) => {
  try {
    const list = await announcementRepo.findActive();
    res.json({ success: true, data: list });
  } catch (error) {
    next(error);
  }
});

/**
 * SPA Fallback Route
 */
if (isBuildFolderExist) {
  app.get('*', (_req, res) => {
    res.sendFile(path.join(REACT_BUILD_FOLDER, 'index.html'));
  });
} else {
  app.get('*', (_req, res) => {
    res.status(404).json({ 
      success: false, 
      message: 'Frontend not available. Please build the frontend first.' 
    });
  });
}

/**
 * Error Handler
 */
app.use(errorHandler as ErrorRequestHandler);

/**
 * Start Server
 */
const PORT = process.env.PORT || SERVER_CONFIG.PORT;
app.listen(PORT, () => {
  console.log(`Server ready on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Frontend URL: ${corsOptions.origin}`);
  if (isBuildFolderExist) {
    console.log(`Static files serving from: ${REACT_BUILD_FOLDER}`);
  }
});

export default app;
