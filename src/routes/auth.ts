import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { UserModel } from '../models/User';
import { PasswordResetModel } from '../models/PasswordReset';
import { 
  RegisterRequest, 
  LoginRequest, 
  AuthResponse, 
  ForgotPasswordRequest, 
  ResetPasswordRequest 
} from '../types';
import { JWT_SECRET, authMiddleware, AuthRequest } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimiter';
import { logger } from '../utils/logger';

const router = Router();

// Test endpoint to verify routes are registered (protected)
router.get('/test', authMiddleware, (_req, res) => {
  res.json({ message: 'Auth routes are working!', path: '/api/auth/test' });
});

// Test endpoint for cookie testing (used by AuthLens tool) - protected
// This endpoint sets a test cookie to verify cookie configuration
router.get('/test-cookies', authMiddleware, (req, res) => {
  // Extract domain from request origin for cross-origin cookie support
  const origin = req.headers.origin;
  const isProduction = process.env.NODE_ENV === 'production';
  
  // For cross-origin requests, use SameSite=None with Secure
  // For same-origin, use SameSite=Lax
  const sameSite = isProduction ? 'none' : 'strict';
  
  // Explicitly set CORS headers to ensure credentials are allowed
  if (origin) {
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Access-Control-Allow-Credentials', 'true');
  }
  
  // Cookie configuration
  const cookieOptions: any = {
    httpOnly: true,
    secure: isProduction, // Required for SameSite=None
    sameSite: sameSite,
    maxAge: 60 * 1000, // 1 minute
    path: '/',
  };
  
  // Optionally set domain if needed for cross-subdomain support
  // Note: Setting domain explicitly can cause issues, so we only set it if needed
  // For Railway, we typically don't need to set domain as cookies work on the same domain
  
  res.cookie('test-cookie', 'test-value', cookieOptions);
  
  res.json({ 
    message: 'Test cookie set successfully',
    cookieConfig: {
      httpOnly: true,
      secure: isProduction,
      sameSite: sameSite,
      path: '/',
      domain: cookieOptions.domain || 'not set (uses default)',
    },
    corsHeaders: {
      'Access-Control-Allow-Origin': origin || 'not set',
      'Access-Control-Allow-Credentials': 'true',
    },
    note: 'For cross-origin requests, SameSite=None with Secure=true is required'
  });
});

// Apply rate limiting to auth routes
router.use(authLimiter);

// Register
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { email, password }: RegisterRequest = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Invalid input types' });
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Password validation (minimum 6 characters)
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    // Create user
    const user = await UserModel.create({ email, password });

    // Generate JWT token
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });

    // Set httpOnly cookie
    // For cross-origin requests (frontend on different domain), use SameSite=None with Secure
    const isProduction = process.env.NODE_ENV === 'production';
    const sameSite = isProduction ? 'none' : 'strict'; // 'none' required for cross-origin cookies
    
    res.cookie('token', token, {
      httpOnly: true,
      secure: isProduction, // Required for SameSite=None
      sameSite: sameSite,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: '/', // Explicitly set path
      // Domain is not set - cookies work on the same domain by default
      // Only set Domain if you need cross-subdomain support
    });

    const response: AuthResponse = {
      user: {
        id: user.id,
        email: user.email,
      },
      token,
    };

    res.status(201).json(response);
  } catch (error) {
    if (error instanceof Error && error.message === 'User already exists') {
      return res.status(409).json({ error: 'User already exists' });
    }
    logger.error('Registration error:', { error, email: req.body.email });
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password }: LoginRequest = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Invalid input types' });
    }

    // Find user
    const user = await UserModel.findByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Verify password
    const isValid = await UserModel.verifyPassword(user, password);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Generate JWT token
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });

    // Set httpOnly cookie
    // For cross-origin requests (frontend on different domain), use SameSite=None with Secure
    const isProduction = process.env.NODE_ENV === 'production';
    const sameSite = isProduction ? 'none' : 'strict'; // 'none' required for cross-origin cookies
    
    res.cookie('token', token, {
      httpOnly: true,
      secure: isProduction, // Required for SameSite=None
      sameSite: sameSite,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: '/', // Explicitly set path
      // Domain is not set - cookies work on the same domain by default
      // Only set Domain if you need cross-subdomain support
    });

    const response: AuthResponse = {
      user: {
        id: user.id,
        email: user.email,
      },
      token,
    };

    res.json(response);
  } catch (error) {
    logger.error('Login error:', { error, email: req.body.email });
    res.status(500).json({ error: 'Login failed' });
  }
});

// Logout
router.post('/logout', (_req: Request, res: Response) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out successfully' });
});

// Get current user (protected - authMiddleware handles authentication)
router.get('/me', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const user = await UserModel.findById(req.userId);

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
      },
    });
  } catch (error) {
    logger.error('Get user error:', { error, userId: req.userId });
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// Forgot password - Request password reset
router.post('/forgot-password', async (req: Request, res: Response) => {
  try {
    const { email }: ForgotPasswordRequest = req.body;

    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Find user (don't reveal if user exists for security)
    const user = await UserModel.findByEmail(email);
    
    // Always return success to prevent email enumeration
    // In production, send email with reset link
    if (user) {
      const resetToken = PasswordResetModel.createToken(user.id, 30); // 30 minutes expiry
      
      // In production, send email with reset link
      // For now, log the token (remove in production!)
      logger.info('Password reset token generated', { 
        userId: user.id, 
        email: user.email,
        token: resetToken // Remove this in production!
      });
      
      // TODO: Send email with reset link
      // Example: https://yourapp.com/reset-password?token=${resetToken}
    }

    // Always return success message
    res.json({ 
      message: 'If an account with that email exists, a password reset link has been sent.' 
    });
  } catch (error) {
    logger.error('Forgot password error:', { error, email: req.body.email });
    res.status(500).json({ error: 'Failed to process password reset request' });
  }
});

// Reset password - Reset password with token
router.post('/reset-password', async (req: Request, res: Response) => {
  try {
    const { token, password }: ResetPasswordRequest = req.body;

    if (!token || !password) {
      return res.status(400).json({ error: 'Token and password are required' });
    }

    if (typeof token !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Invalid input types' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    // Verify token
    const userId = await PasswordResetModel.verifyToken(token);
    if (!userId) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    // Find user
    const user = await UserModel.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update password
    await UserModel.updatePassword(userId, password);

    logger.info('Password reset successful', { userId: user.id, email: user.email });

    res.json({ message: 'Password reset successful' });
  } catch (error) {
    logger.error('Reset password error:', { error });
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

// Change password (requires authentication)
router.post('/change-password', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }

    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      return res.status(400).json({ error: 'Invalid input types' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }

    if (!req.userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Find user
    const user = await UserModel.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Verify current password
    const isValid = await UserModel.verifyPassword(user, currentPassword);
    if (!isValid) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    // Update password
    await UserModel.updatePassword(req.userId, newPassword);

    logger.info('Password changed successfully', { userId: user.id, email: user.email });

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    logger.error('Change password error:', { error, userId: req.userId });
    res.status(500).json({ error: 'Failed to change password' });
  }
});

// Update email (requires authentication)
router.put('/email', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { email } = req.body;

    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Email is required' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    if (!req.userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Update email (the method already checks for duplicates)
    await UserModel.updateEmail(req.userId, email);
    const updatedUser = await UserModel.findById(req.userId);
    if (!updatedUser) {
      return res.status(500).json({ error: 'Failed to update email' });
    }

    logger.info('Email updated successfully', { userId: updatedUser.id, newEmail: updatedUser.email });

    res.json({
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
      },
      message: 'Email updated successfully',
    });
  } catch (error) {
    logger.error('Update email error:', { error, userId: req.userId });
    res.status(500).json({ error: 'Failed to update email' });
  }
});

// Delete account (requires authentication)
router.delete('/account', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Find user
    const user = await UserModel.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Delete user (in production, this would be a database operation)
    // Note: In production, you might want to soft-delete instead
    await UserModel.delete(req.userId);
    
    logger.info('Account deleted', { userId: user.id, email: user.email });

    // Clear cookie
    res.clearCookie('token');

    res.json({ message: 'Account deleted successfully' });
  } catch (error) {
    logger.error('Delete account error:', { error, userId: req.userId });
    res.status(500).json({ error: 'Failed to delete account' });
  }
});

export default router;
