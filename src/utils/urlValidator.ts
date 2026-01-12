import { URL } from 'url';

/**
 * Validates URL and prevents SSRF attacks by blocking:
 * - Private/internal IP addresses
 * - Localhost (127.0.0.1, ::1, localhost)
 * - Cloud metadata endpoints
 * - Internal network ranges
 */
export class UrlValidator {
  // Private IP ranges (IPv4)
  private static readonly PRIVATE_IP_RANGES = [
    { start: '10.0.0.0', end: '10.255.255.255' },
    { start: '172.16.0.0', end: '172.31.255.255' },
    { start: '192.168.0.0', end: '192.168.255.255' },
    { start: '169.254.0.0', end: '169.254.255.255' }, // Link-local
    { start: '127.0.0.0', end: '127.255.255.255' }, // Loopback
  ];

  // Blocked hostnames
  private static readonly BLOCKED_HOSTNAMES = [
    'localhost',
    '127.0.0.1',
    '0.0.0.0',
    '::1',
    '0:0:0:0:0:0:0:1',
    '[::1]',
    '[::]',
  ];

  // Cloud metadata endpoints
  private static readonly BLOCKED_PATHS = [
    '/metadata',
    '/latest/meta-data',
    '/computeMetadata',
    '/.well-known',
  ];

  /**
   * Validates URL and checks for SSRF vulnerabilities
   */
  static validate(urlString: string): { valid: boolean; error?: string } {
    try {
      const url = new URL(urlString);

      // Only allow http and https protocols
      if (!['http:', 'https:'].includes(url.protocol)) {
        return { valid: false, error: 'Only HTTP and HTTPS protocols are allowed' };
      }

      // Check blocked hostnames
      const hostname = url.hostname.toLowerCase();
      if (this.BLOCKED_HOSTNAMES.includes(hostname)) {
        return { valid: false, error: 'Localhost and private addresses are not allowed' };
      }

      // Check for cloud metadata endpoints in path
      const pathname = url.pathname.toLowerCase();
      for (const blockedPath of this.BLOCKED_PATHS) {
        if (pathname.startsWith(blockedPath)) {
          return { valid: false, error: 'Metadata endpoints are not allowed' };
        }
      }

      // Resolve DNS and check IP address (for IPv4)
      if (this.isIPv4(hostname)) {
        if (this.isPrivateIP(hostname)) {
          return { valid: false, error: 'Private IP addresses are not allowed' };
        }
      }

      // Additional validation: block localhost variations
      if (hostname.includes('localhost') || hostname.includes('127.') || hostname.includes('0.0.0.0')) {
        return { valid: false, error: 'Localhost addresses are not allowed' };
      }

      return { valid: true };
    } catch (error) {
      return { valid: false, error: 'Invalid URL format' };
    }
  }

  /**
   * Check if string is an IPv4 address
   */
  private static isIPv4(hostname: string): boolean {
    const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;
    return ipv4Regex.test(hostname);
  }

  /**
   * Check if IP address is in private range
   */
  private static isPrivateIP(ip: string): boolean {
    const parts = ip.split('.').map(Number);

    for (const range of this.PRIVATE_IP_RANGES) {
      const rangeStart = this.ipToNumber(range.start);
      const rangeEnd = this.ipToNumber(range.end);
      const ipNum = this.ipToNumber(ip);

      if (ipNum >= rangeStart && ipNum <= rangeEnd) {
        return true;
      }
    }

    return false;
  }

  /**
   * Convert IP address to number for comparison
   */
  private static ipToNumber(ip: string): number {
    const parts = ip.split('.').map(Number);
    return parts[0] * 256 * 256 * 256 + parts[1] * 256 * 256 + parts[2] * 256 + parts[3];
  }
}
