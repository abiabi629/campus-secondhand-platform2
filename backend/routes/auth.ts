import { Router, Request, Response, NextFunction } from 'express';
import { UserRepository } from '../repositories/users';
import { signupUserSchema, loginUserSchema, User } from '../db/schema';
import jwt from 'jsonwebtoken';
import { JWT_CONFIG, AUTH_ERRORS } from '../config/constants';
import { AppError } from '../middleware/errorHandler';
import { authenticateLocal, authenticateJWT } from '../middleware/auth';
import { AuthRequest } from '../middleware/auth';

const router = Router();
const userRepo = new UserRepository();

// Type definitions
interface SignupRequest extends Request {
  body: {
    email: string;
    password: string;
    confirmPassword: string;
    name: string;
  };
}

interface UpdateProfileRequest extends Request {
  body: {
    name?: string;
    phone?: string;
    studentId?: string;
    avatar?: string;
  };
}

// Signup route
const signupHandler = async (
  req: SignupRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    // Validate request data
    const validatedData = signupUserSchema.parse(req.body);

    // Check if user already exists
    const existingUser = await userRepo.findByEmail(validatedData.email);
    if (existingUser) {
      throw new AppError(AUTH_ERRORS.EMAIL_ALREADY_EXISTS, 400);
    }

    // Create user
    const user = await userRepo.create({
      email: validatedData.email,
      password: validatedData.password,
      name: validatedData.name,
    });

    // Generate JWT token
    const token = generateToken(user);

    // Return response
    res.status(201).json({
      success: true,
      data: {
        message: 'Signup successful',
        token,
        user: sanitizeUser(user),
      },
    });
  } catch (error) {
    // Log error for debugging
    console.error('Signup error:', error);
    next(error);
  }
};

// Login route
const loginHandler = (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    
    // Check if user is banned
    if (user.isBanned) {
      throw new AppError('Account is banned', 403);
    }

    // Generate JWT token
    const token = generateToken(user);

    // Return response
    res.json({
      success: true,
      data: {
        message: 'Login successful',
        token,
        user: sanitizeUser(user),
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    next(error);
  }
};

// Get current user
const getCurrentUser = (req: AuthRequest, res: Response) => {
  const user = req.user!;
  res.json({
    success: true,
    data: {
      user: sanitizeUser(user),
    },
  });
};

// Update current user profile
const updateCurrentUser = async (req: UpdateProfileRequest & AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { name, phone, studentId, avatar } = req.body;
    
    // Validate input data
    if (phone && !/^\d{11}$/.test(phone)) {
      throw new AppError('Invalid phone number format', 400);
    }
    
    if (studentId && !/^\d{8,12}$/.test(studentId)) {
      throw new AppError('Invalid student ID format', 400);
    }

    // Update user
    const updated = await userRepo.update(userId, { name, phone, studentId, avatar });
    
    // Return response
    res.json({ success: true, data: { user: sanitizeUser(updated) } });
  } catch (error) {
    console.error('Update profile error:', error);
    next(error);
  }
};

// Helper functions
const generateToken = (user: User) => {
  const jwtSecret = JWT_CONFIG.SECRET || JWT_CONFIG.FALLBACK_SECRET;
  if (!jwtSecret) {
    throw new Error('JWT secret is not configured');
  }
  
  return jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    jwtSecret,
    {
      expiresIn: JWT_CONFIG.EXPIRES_IN || '7d',
      algorithm: 'HS256',
    }
  );
};

const sanitizeUser = (user: User) => ({
  id: user.id,
  email: user.email,
  name: user.name,
  avatar: user.avatar,
  phone: user.phone,
  studentId: user.studentId,
  role: user.role,
  isVerified: user.isVerified,
  creditScore: user.creditScore,
  isBanned: user.isBanned,
  createdAt: user.createdAt,
});

// Routes
router.post('/signup', signupHandler);
router.post('/login', authenticateLocal, loginHandler);
router.get('/me', authenticateJWT, getCurrentUser);
router.put('/me', authenticateJWT, updateCurrentUser);

export default router;
