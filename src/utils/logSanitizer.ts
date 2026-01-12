/**
 * Sanitizes user input to prevent log injection attacks
 * Removes or escapes control characters, newlines, and other dangerous characters
 */

export class LogSanitizer {
  /**
   * Sanitizes a string to prevent log injection
   * Removes control characters, newlines, and other dangerous characters
   */
  static sanitize(input: unknown): string {
    if (input === null || input === undefined) {
      return String(input);
    }

    if (typeof input !== 'string') {
      // For non-string values, convert to string and sanitize
      return this.sanitize(String(input));
    }

    // Remove control characters (except space)
    // Control characters: \x00-\x1F and \x7F-\x9F
    let sanitized = input.replace(/[\x00-\x1F\x7F-\x9F]/g, '');

    // Replace newlines and carriage returns with spaces
    sanitized = sanitized.replace(/[\r\n]+/g, ' ');

    // Limit length to prevent log flooding
    const maxLength = 1000;
    if (sanitized.length > maxLength) {
      sanitized = sanitized.substring(0, maxLength) + '...[truncated]';
    }

    return sanitized;
  }

  /**
   * Sanitizes an object recursively
   */
  static sanitizeObject(obj: unknown): unknown {
    if (obj === null || obj === undefined) {
      return obj;
    }

    if (typeof obj === 'string') {
      return this.sanitize(obj);
    }

    if (typeof obj !== 'object') {
      return obj;
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.sanitizeObject(item));
    }

    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      const sanitizedKey = this.sanitize(key);
      sanitized[sanitizedKey] = this.sanitizeObject(value);
    }

    return sanitized;
  }

  /**
   * Sanitizes sensitive fields (like passwords) by masking them
   */
  static maskSensitive(data: Record<string, unknown>): Record<string, unknown> {
    const sensitiveFields = ['password', 'token', 'secret', 'apiKey', 'apikey', 'authorization'];
    const masked: Record<string, unknown> = { ...data };

    for (const key of Object.keys(masked)) {
      if (sensitiveFields.some(field => key.toLowerCase().includes(field))) {
        masked[key] = '***REDACTED***';
      }
    }

    return masked;
  }
}
