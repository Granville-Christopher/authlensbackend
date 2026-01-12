import axios, { AxiosError, AxiosRequestConfig } from 'axios';
import {
  AuthTestResponse,
  Status,
  TestResult,
  SecurityWarning,
  ResponseHeaders,
} from '../types';

export class AuthTester {
  async testAuth(url: string): Promise<AuthTestResponse> {
    const warnings: SecurityWarning[] = [];

    // Test OPTIONS preflight request
    const corsResult = await this.testCORS(url, warnings);
    
    // Test GET request with credentials
    const { cookieResult, sessionResult } = await this.testCookiesAndSession(url, warnings);

    return {
      cors: corsResult,
      cookies: cookieResult,
      session: sessionResult,
      security: {
        warnings,
      },
    };
  }

  private async testCORS(url: string, warnings: SecurityWarning[]): Promise<TestResult> {
    try {
      const options: AxiosRequestConfig = {
        method: 'OPTIONS',
        url,
        timeout: 10000, // 10 second timeout
        headers: {
          'Origin': 'https://authlens.app',
          'Access-Control-Request-Method': 'GET',
          'Access-Control-Request-Headers': 'Content-Type',
        },
        validateStatus: () => true, // Don't throw on any status
      };

      const response = await axios(options);

      const acao = this.getHeader(response.headers as ResponseHeaders, 'access-control-allow-origin');
      const acac = this.getHeader(response.headers as ResponseHeaders, 'access-control-allow-credentials');

      // Check if credentials are enabled with wildcard origin
      if (acao === '*' && acac === 'true') {
        warnings.push({
          severity: 'error',
          message: 'CORS allows wildcard origin with credentials',
          fix: 'Set Access-Control-Allow-Origin to specific origin instead of * when credentials are enabled',
        });
        return {
          status: 'broken',
          details: 'CORS allows wildcard (*) origin with credentials enabled. This is not allowed by browsers.',
          fix: 'Set Access-Control-Allow-Origin to your specific origin (e.g., https://yourdomain.com) instead of *, or disable Access-Control-Allow-Credentials.',
        };
      }

      // Check if credentials header is present but origin is wildcard
      if (acao === '*' && acac) {
        return {
          status: 'broken',
          details: 'CORS allows wildcard (*) origin with credentials. Browsers reject this configuration.',
          fix: 'Set Access-Control-Allow-Origin to your specific origin instead of *, or remove Access-Control-Allow-Credentials header.',
        };
      }

      // Check if credentials are needed but not allowed
      if (!acac && acao !== '*') {
        return {
          status: 'warning',
          details: 'CORS preflight succeeded, but Access-Control-Allow-Credentials is not set. Cookies/credentials will not be sent cross-origin.',
          fix: 'If you need to send cookies, add Access-Control-Allow-Credentials: true header.',
        };
      }

      if (!acao) {
        return {
          status: 'broken',
          details: 'No Access-Control-Allow-Origin header in CORS preflight response.',
          fix: 'Add Access-Control-Allow-Origin header to your OPTIONS response. Set it to your frontend origin or * (only if credentials are not used).',
        };
      }

      return {
        status: 'ok',
        details: `CORS preflight successful. Origin: ${acao}, Credentials: ${acac || 'not set'}`,
        fix: 'CORS is configured correctly.',
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
          return {
            status: 'broken',
            details: `Cannot connect to ${url}. Server may be down or URL is invalid.`,
            fix: 'Verify the URL is correct and the server is running and accessible.',
          };
        }
        return {
          status: 'broken',
          details: `CORS preflight failed: ${error.message}`,
          fix: 'Ensure your server responds to OPTIONS requests with appropriate CORS headers.',
        };
      }
      return {
        status: 'broken',
        details: `Unexpected error during CORS test: ${error instanceof Error ? error.message : 'Unknown error'}`,
        fix: 'Check server logs and network connectivity.',
      };
    }
  }

  private async testCookiesAndSession(url: string, warnings: SecurityWarning[]): Promise<{
    cookieResult: TestResult;
    sessionResult: TestResult;
  }> {
    try {
      const config: AxiosRequestConfig = {
        method: 'GET',
        url,
        timeout: 10000, // 10 second timeout
        withCredentials: true,
        headers: {
          'Origin': 'https://authlens.app',
        },
        validateStatus: () => true,
        maxRedirects: 5,
      };

      const response = await axios(config);
      const setCookieHeadersRaw = response.headers['set-cookie'];
      const setCookieHeaders = Array.isArray(setCookieHeadersRaw) 
        ? setCookieHeadersRaw 
        : setCookieHeadersRaw 
          ? [setCookieHeadersRaw] 
          : [];

      if (setCookieHeaders.length === 0) {
        const cookieHeader = response.headers['cookie'] || response.headers['Cookie'];
        if (!cookieHeader) {
          return {
            cookieResult: {
              status: 'warning',
              details: 'No Set-Cookie headers found. Server is not setting any cookies.',
              fix: 'If authentication uses cookies, ensure your server sets them via Set-Cookie header.',
            },
            sessionResult: {
              status: 'warning',
              details: 'No cookies detected. Session management may use different mechanism (tokens, etc.).',
              fix: 'Verify if your authentication uses cookies or tokens. If tokens, this check may not apply.',
            },
          };
        }
      }

      // Analyze cookie flags
      const cookieIssues: string[] = [];
      const cookieFixes: string[] = [];

      for (const cookieHeader of setCookieHeaders) {
        const cookieStr = typeof cookieHeader === 'string' ? cookieHeader : String(cookieHeader);
        
        const hasSecure = /Secure/i.test(cookieStr);
        const hasSameSiteNone = /SameSite=None/i.test(cookieStr);
        const hasSameSiteStrict = /SameSite=Strict/i.test(cookieStr);
        const hasSameSiteLax = /SameSite=Lax/i.test(cookieStr);
        const hasHttpOnly = /HttpOnly/i.test(cookieStr);
        const hasDomain = /Domain=/i.test(cookieStr);
        const hasPath = /Path=/i.test(cookieStr);

        // Critical: SameSite=None requires Secure
        if (hasSameSiteNone && !hasSecure) {
          cookieIssues.push('Cookie uses SameSite=None without Secure flag');
          cookieFixes.push('Add Secure flag to cookies with SameSite=None (required by browsers)');
          warnings.push({
            severity: 'error',
            message: 'Cookie has SameSite=None but missing Secure flag',
            fix: 'Add Secure flag to the Set-Cookie header. Browsers reject SameSite=None cookies without Secure.',
          });
        }

        // Warning: Missing Domain/Path
        if (!hasDomain) {
          cookieIssues.push('Cookie missing Domain attribute');
          cookieFixes.push('Consider setting Domain attribute for cross-subdomain support');
        }

        if (!hasPath) {
          cookieIssues.push('Cookie missing Path attribute');
          cookieFixes.push('Consider setting Path attribute (e.g., Path=/) to control cookie scope');
        }

        // Security: Missing HttpOnly for session cookies
        if (!hasHttpOnly && (hasSameSiteNone || hasSameSiteLax || hasSameSiteStrict)) {
          warnings.push({
            severity: 'warning',
            message: 'Cookie missing HttpOnly flag',
            fix: 'Add HttpOnly flag to prevent JavaScript access (protects against XSS attacks)',
          });
        }
      }

      let cookieStatus: Status = 'ok';
      if (cookieIssues.some(issue => issue.includes('SameSite=None'))) {
        cookieStatus = 'broken';
      } else if (cookieIssues.length > 0) {
        cookieStatus = 'warning';
      }

      const cookieResult: TestResult = {
        status: cookieStatus,
        details: cookieIssues.length > 0
          ? cookieIssues.join('; ')
          : 'Cookie flags are properly configured',
        fix: cookieFixes.length > 0
          ? cookieFixes.join('; ')
          : 'Cookies are configured correctly',
      };

      // Test if cookies are sent back
      const cookieHeader = response.headers['cookie'] || response.headers['Cookie'];
      const sessionStatus: Status = cookieHeader ? 'ok' : 'warning';
      const sessionDetails = cookieHeader
        ? 'Cookies are being sent with requests'
        : 'Cookies may not be sent back due to SameSite policy, domain mismatch, or browser settings';
      const sessionFix = cookieHeader
        ? 'Session cookies are working correctly'
        : 'Ensure SameSite, Domain, and Secure flags are set correctly. Test in a real browser environment.';

      return {
        cookieResult,
        sessionResult: {
          status: sessionStatus,
          details: sessionDetails,
          fix: sessionFix,
        },
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
          return {
            cookieResult: {
              status: 'broken',
              details: `Request timed out while connecting to ${url}. Server may be too slow or unresponsive.`,
              fix: 'Check if the server is responding. The request timed out after 10 seconds.',
            },
            sessionResult: {
              status: 'broken',
              details: `Request timed out while connecting to ${url}. Server may be too slow or unresponsive.`,
              fix: 'Check if the server is responding. The request timed out after 10 seconds.',
            },
          };
        }
        if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
          return {
            cookieResult: {
              status: 'broken',
              details: `Cannot connect to ${url}`,
              fix: 'Verify the URL is correct and the server is running.',
            },
            sessionResult: {
              status: 'broken',
              details: `Cannot connect to ${url}`,
              fix: 'Verify the URL is correct and the server is running.',
            },
          };
        }
        return {
          cookieResult: {
            status: 'broken',
            details: `Request failed: ${error.message}`,
            fix: 'Check server logs and ensure the endpoint is accessible.',
          },
          sessionResult: {
            status: 'broken',
            details: `Request failed: ${error.message}`,
            fix: 'Check server logs and ensure the endpoint is accessible.',
          },
        };
      }
      return {
        cookieResult: {
          status: 'broken',
          details: `Unexpected error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          fix: 'Check server logs and network connectivity.',
        },
        sessionResult: {
          status: 'broken',
          details: `Unexpected error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          fix: 'Check server logs and network connectivity.',
        },
      };
    }
  }

  private getHeader(headers: ResponseHeaders, name: string): string | undefined {
    const lowerName = name.toLowerCase();
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === lowerName) {
        return Array.isArray(value) ? value[0] : value;
      }
    }
    return undefined;
  }
}
