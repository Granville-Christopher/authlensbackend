export interface AuthTestRequest {
  url: string;
}

export type Status = 'ok' | 'warning' | 'broken';

export interface TestResult {
  status: Status;
  details: string;
  fix: string;
}

export interface SecurityWarning {
  severity: 'warning' | 'error';
  message: string;
  fix: string;
}

export interface AuthTestResponse {
  cors: TestResult;
  cookies: TestResult;
  session: TestResult;
  security: {
    warnings: SecurityWarning[];
  };
}

export interface ResponseHeaders {
  [key: string]: string | string[] | undefined;
}

export interface User {
  id: string;
  email: string;
  password: string;
  createdAt: Date;
}

export interface RegisterRequest {
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface AuthResponse {
  user: {
    id: string;
    email: string;
  };
  token: string;
}
