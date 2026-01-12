import crypto from 'crypto';
import mongoose from 'mongoose';
import { PasswordResetSchemaModel, IPasswordReset } from './PasswordReset.schema';

export class PasswordResetModel {
  /**
   * Create a password reset token
   */
  static async createToken(userId: string, expiresInMinutes: number = 30): Promise<string> {
    // Remove any existing tokens for this user
    await PasswordResetSchemaModel.deleteMany({ userId: new mongoose.Types.ObjectId(userId) });

    // Generate a secure random token
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000);

    await PasswordResetSchemaModel.create({
      userId: new mongoose.Types.ObjectId(userId),
      token,
      expiresAt,
    });

    return token;
  }

  /**
   * Verify and consume a password reset token
   */
  static async verifyToken(token: string): Promise<string | null> {
    const resetToken = await PasswordResetSchemaModel.findOne({ token });

    if (!resetToken) {
      return null; // Token not found
    }

    if (new Date() > resetToken.expiresAt) {
      // Token expired (should be auto-deleted by TTL, but check anyway)
      await PasswordResetSchemaModel.deleteOne({ token });
      return null;
    }

    // Token is valid, consume it (delete it)
    await PasswordResetSchemaModel.deleteOne({ token });
    return resetToken.userId.toString();
  }

  /**
   * Remove token (for testing/cleanup)
   */
  static async removeToken(token: string): Promise<void> {
    await PasswordResetSchemaModel.deleteOne({ token });
  }
}
