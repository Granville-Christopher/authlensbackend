import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UserModel } from '../models/User';
import { EnvValidator } from '../utils/envValidator';
import { logger } from '../utils/logger';

const JWT_SECRET = EnvValidator.get('JWT_SECRET', 'your-secret-key-change-in-production');

export interface AuthRequest extends Request {
  userId?: string;
  user?: {
    id: string;
    email: string;
  };
}

export const authMiddleware = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Try to get token from cookie first
    let token = req.cookies?.token;

    // Fallback to Authorization header
    if (!token && req.headers.authorization) {
      const authHeader = req.headers.authorization;
      if (authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      }
    }

    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
      const user = await UserModel.findById(decoded.userId);

      if (!user) {
        res.status(401).json({ error: 'Invalid token' });
        return;
      }

      req.userId = user.id;
      req.user = {
        id: user.id,
        email: user.email,
      };

      next();
    } catch (err) {
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }
  } catch (error) {
    res.status(500).json({ error: 'Authentication error' });
    return;
  }
};

export { JWT_SECRET };
