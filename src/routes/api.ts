import { Router, Request, Response } from 'express';
import { AuthTester } from '../services/authTester';
import { AuthTestRequest } from '../types';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { UrlValidator } from '../utils/urlValidator';
import { testAuthLimiter } from '../middleware/rateLimiter';
import { logger } from '../utils/logger';

const router = Router();
const authTester = new AuthTester();

router.post('/test-auth', authMiddleware, testAuthLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const { url }: AuthTestRequest = req.body;

    if (!url || typeof url !== 'string') {
      return res.status(400).json({
        error: 'URL is required and must be a string',
      });
    }

    // SSRF Protection: Validate URL and block private/internal IPs
    const validation = UrlValidator.validate(url);
    if (!validation.valid) {
      return res.status(400).json({
        error: validation.error || 'Invalid URL',
      });
    }

    // Perform auth test
    const result = await authTester.testAuth(url);

    res.json(result);
  } catch (error) {
    logger.error('Error testing auth:', { 
      error, 
      url: req.body.url, 
      userId: req.userId 
    });
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
