# AuthLens Backend

Backend API server for AuthLens - A developer tool for debugging authentication issues (cookies, CORS, sessions).

## Tech Stack

- **Runtime**: Node.js
- **Language**: TypeScript
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose
- **Authentication**: JWT (JSON Web Tokens)
- **Security**: Helmet, CORS, Rate Limiting
- **Logging**: Winston with log sanitization
- **Documentation**: Swagger/OpenAPI

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- MongoDB instance (local or cloud)

## Installation

```bash
# Install dependencies
npm install
```

## Environment Variables

Create a `.env` file in the `backend/` directory with the following variables:

```env
# Server Configuration
PORT=3001
NODE_ENV=development

# Database
MONGODB_URI=mongodb://localhost:27017/authlens

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters-long

# Frontend URL (for CORS)
FRONTEND_URL=http://localhost:5173

# API URL (for Swagger docs)
API_URL=http://localhost:3001
```

### Required Variables

- `JWT_SECRET`: Secret key for signing JWT tokens (minimum 32 characters in production)
- `MONGODB_URI`: MongoDB connection string

### Optional Variables

- `PORT`: Server port (default: 3001)
- `NODE_ENV`: Environment mode (development/production)
- `FRONTEND_URL`: Frontend URL for CORS configuration
- `API_URL`: Backend URL for Swagger documentation

## Development

```bash
# Start development server with hot reload
npm run dev
```

The server will run on `http://localhost:3001` (or the port specified in `PORT`).

## Build

```bash
# Compile TypeScript to JavaScript
npm run build
```

The compiled JavaScript files will be in the `dist/` directory.

## Production

```bash
# Build the project
npm run build

# Start the production server
npm start
```

## Project Structure

```
backend/
├── src/
│   ├── config/          # Configuration files
│   │   ├── database.ts  # MongoDB connection
│   │   └── swagger.ts   # Swagger/OpenAPI setup
│   ├── middleware/      # Express middleware
│   │   ├── auth.ts      # JWT authentication
│   │   ├── errorHandler.ts  # Error handling
│   │   └── rateLimiter.ts   # Rate limiting
│   ├── models/          # Database models
│   │   ├── User.ts      # User model and methods
│   │   ├── User.schema.ts
│   │   ├── PasswordReset.ts
│   │   └── PasswordReset.schema.ts
│   ├── routes/          # API routes
│   │   ├── api.ts       # General API routes
│   │   ├── api.docs.ts  # API documentation
│   │   ├── auth.ts      # Authentication routes
│   │   └── auth.docs.ts # Auth documentation
│   ├── services/        # Business logic
│   │   └── authTester.ts # Auth testing service
│   ├── types/           # TypeScript type definitions
│   │   └── index.ts
│   ├── utils/           # Utility functions
│   │   ├── envValidator.ts  # Environment validation
│   │   ├── logger.ts         # Winston logger
│   │   ├── logSanitizer.ts   # Log sanitization
│   │   └── urlValidator.ts  # URL validation
│   └── server.ts        # Main server file
├── dist/                # Compiled JavaScript (generated)
├── logs/                # Log files (generated)
├── package.json
├── tsconfig.json
└── README.md
```

## API Endpoints

### Authentication Routes (`/api/auth`)

- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/logout` - Logout user
- `GET /api/auth/me` - Get current user (protected)
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Reset password with token
- `POST /api/auth/change-password` - Change password (protected)
- `PUT /api/auth/email` - Update email (protected)
- `DELETE /api/auth/account` - Delete account (protected)
- `GET /api/auth/test` - Test endpoint for route verification
- `GET /api/auth/test-cookies` - Test endpoint for cookie configuration

### API Routes (`/api`)

- `POST /api/test-auth` - Test authentication configuration of a target URL
- `GET /api/health` - Health check endpoint
- `GET /debug/routes` - List all registered routes (development only)

### Documentation

- `GET /api-docs` - Swagger UI documentation
- `GET /api-docs.json` - OpenAPI JSON specification

## Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcryptjs for password hashing
- **Rate Limiting**: Protection against brute force attacks
- **Helmet**: Security headers
- **CORS**: Configurable cross-origin resource sharing
- **Log Sanitization**: Prevents log injection attacks
- **Input Validation**: URL and environment variable validation
- **Error Handling**: Centralized error handling middleware

## Logging

Logs are written to:
- `logs/combined.log` - All logs
- `logs/error.log` - Error logs only
- `logs/exceptions.log` - Uncaught exceptions
- `logs/rejections.log` - Unhandled promise rejections

Logs are sanitized to prevent:
- Log injection attacks
- Sensitive data exposure (passwords, tokens, secrets)
- Excessively long log entries

## Database Models

### User

- `email`: String (unique, indexed, lowercase, trimmed)
- `password`: String (hashed with bcrypt)

### PasswordReset

- `userId`: ObjectId (reference to User)
- `token`: String (unique, indexed)
- `expiresAt`: Date (TTL index for automatic deletion)

## Deployment

### Railway

1. Set the **Root Directory** to `backend/` in Railway dashboard
2. Set environment variables in Railway:
   - `JWT_SECRET` (min 32 characters)
   - `MONGODB_URI` (use Railway's `MONGO_URL` for private endpoint)
   - `NODE_ENV=production`
   - `FRONTEND_URL` (your frontend URL)
   - `API_URL` (your backend URL)
3. Railway will automatically:
   - Run `npm install`
   - Run `npm run build`
   - Run `npm start`

### Environment Variables for Railway

- Use `MONGO_URL` (private endpoint) to avoid egress fees
- Use `MONGO_PUBLIC_URL` (public endpoint) if connecting from outside Railway
- `PORT` is automatically set by Railway

## Development Notes

- The server uses `trust proxy` setting for correct IP detection behind Railway's proxy
- CORS is configured to allow credentials in production
- Cookies use `SameSite: 'none'` and `Secure: true` in production for cross-origin support
- TypeScript compilation errors will prevent the build from completing

## Troubleshooting

### MongoDB Connection Issues

- Ensure `MONGODB_URI` is correctly formatted
- For Railway, use `MONGO_URL` (private) or `MONGO_PUBLIC_URL` (public)
- Check MongoDB service is running and accessible

### Environment Variable Errors

- Ensure all required variables are set
- Check `.env` file is in the `backend/` directory
- Verify `JWT_SECRET` is at least 32 characters in production

### Build Errors

- Run `npm install` to ensure all dependencies are installed
- Check TypeScript compilation errors in the terminal
- Ensure `tsconfig.json` is properly configured

## License

MIT
