/**
 * Validates required environment variables
 */
export class EnvValidator {
  private static readonly REQUIRED_VARS: string[] = [
    'JWT_SECRET',
    'MONGODB_URI',
  ];

  private static readonly OPTIONAL_VARS: Record<string, string> = {
    PORT: '3001',
    NODE_ENV: 'development',
    FRONTEND_URL: 'http://localhost:5173',
  };

  /**
   * Validates all required environment variables
   */
  static validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check required variables
    for (const varName of this.REQUIRED_VARS) {
      if (!process.env[varName] || process.env[varName]!.trim() === '') {
        errors.push(`Required environment variable ${varName} is not set`);
      }
    }

    // Check for default JWT_SECRET in production
    if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET === 'your-secret-key-change-in-production') {
      errors.push('JWT_SECRET must be changed from default value in production');
    }

    // Validate JWT_SECRET strength
    if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
      errors.push('JWT_SECRET must be at least 32 characters long');
    }

    // Validate MONGODB_URI format (basic check)
    const mongoUri = process.env.MONGODB_URI;
    if (mongoUri && !mongoUri.startsWith('mongodb://') && !mongoUri.startsWith('mongodb+srv://')) {
      errors.push('MONGODB_URI must be a valid MongoDB connection string (starts with mongodb:// or mongodb+srv://)');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Gets environment variable with fallback
   */
  static get(varName: string, defaultValue?: string): string {
    return process.env[varName] || defaultValue || '';
  }

  /**
   * Gets required environment variable (throws if not set)
   */
  static getRequired(varName: string): string {
    const value = process.env[varName];
    if (!value) {
      throw new Error(`Required environment variable ${varName} is not set`);
    }
    return value;
  }
}
