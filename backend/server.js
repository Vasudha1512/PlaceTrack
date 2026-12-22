import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import { connectDB } from './config/db.js';
import { validateProductionSecurityConfig } from './utils/jwt.js';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import companyRoutes from './routes/company.routes.js';
import driveRoutes from './routes/drive.routes.js';
import studentRoutes from './routes/student.routes.js';
import applicationRoutes from './routes/application.routes.js';
import adminRoutes from './routes/admin.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import resumeRoutes from './routes/resume.routes.js';
import { resolveRequestDbScopeMiddleware } from './middleware/dbScope.middleware.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

// Load environment variables
dotenv.config();

// Fail fast on unsafe configuration in production
validateProductionSecurityConfig();

// Initialize Express application
const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

// Trust reverse proxy headers (e.g. Render, Railway, Vercel, Nginx) for accurate rate limiting
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Connect to MongoDB
connectDB();

// Security HTTP Headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Core CORS Middleware
const defaultDevOrigins = isProduction
  ? []
  : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000'];
const configuredOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map((s) => s.trim()).filter(Boolean)
  : [];
const allowedOrigins = Array.from(new Set([...defaultDevOrigins, ...configuredOrigins]));

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests without Origin header (server-to-server, curl, health checks)
    if (!origin) {
      return callback(null, true);
    }
    if (allowedOrigins.includes(origin) || (!isProduction && allowedOrigins.includes('*'))) {
      return callback(null, true);
    }
    return callback(new Error(`CORS policy violation: origin ${origin} is not allowed.`));
  },
  credentials: true
}));

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(resolveRequestDbScopeMiddleware);

// Root welcome route (minimal in production)
app.get('/', (req, res) => {
  if (isProduction) {
    return res.json({
      name: 'PlaceTrack API',
      version: '1.0.0',
      status: 'operational'
    });
  }

  return res.json({
    name: 'PlaceTrack API',
    version: '1.0.0',
    description: 'Campus Placement Management System Backend API',
    endpoints: {
      health: 'GET /api/v1/health',
      auth: {
        register: 'POST /api/v1/auth/register',
        verifyEmail: 'POST /api/v1/auth/verify-email',
        resendVerification: 'POST /api/v1/auth/resend-verification',
        login: 'POST /api/v1/auth/login',
        forgotPassword: 'POST /api/v1/auth/forgot-password',
        resetPassword: 'POST /api/v1/auth/reset-password',
        me: 'GET /api/v1/auth/me',
        logout: 'POST /api/v1/auth/logout'
      },
      companies: {
        me: 'GET /api/v1/companies/me',
        create: 'POST /api/v1/companies',
        list: 'GET /api/v1/companies',
        details: 'GET /api/v1/companies/:id',
        update: 'PUT /api/v1/companies/:id',
        verify: 'PATCH /api/v1/companies/:id/verification'
      },
      drives: {
        create: 'POST /api/v1/drives',
        list: 'GET /api/v1/drives',
        details: 'GET /api/v1/drives/:id',
        update: 'PUT /api/v1/drives/:id',
        status: 'PATCH /api/v1/drives/:id/status',
        delete: 'DELETE /api/v1/drives/:id',
        applicants: 'GET /api/v1/drives/:driveId/applications'
      },
      students: {
        me: 'GET /api/v1/students/me',
        updateMe: 'PUT /api/v1/students/me',
        updateResume: 'PATCH /api/v1/students/me/resume',
        eligibility: 'GET /api/v1/students/me/eligibility/:driveId',
        list: 'GET /api/v1/students',
        details: 'GET /api/v1/students/:id'
      },
      applications: {
        apply: 'POST /api/v1/applications/:driveId',
        myApplications: 'GET /api/v1/applications/me',
        details: 'GET /api/v1/applications/:id',
        updateStatus: 'PATCH /api/v1/applications/:id/status'
      },
      admin: {
        dashboard: 'GET /api/v1/admin/dashboard',
        reports: 'GET /api/v1/admin/reports',
        applications: 'GET /api/v1/admin/applications',
        userStatus: 'PATCH /api/v1/admin/users/:id/status'
      }
    }
  });
});

// Health Probes & API Routes
app.use('/health', healthRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/auth', authRoutes); // Convenience alias
app.use('/api/v1/companies', companyRoutes);
app.use('/api/v1/drives', driveRoutes);
app.use('/api/v1/students', studentRoutes);
app.use('/api/v1/applications', applicationRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/resumes', resumeRoutes);

// Error Handling Middleware
app.use(notFound);
app.use(errorHandler);

// Start Server
const server = app.listen(PORT, () => {
  console.log(`🚀 PlaceTrack backend server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
  console.log(`📡 Health Check: http://localhost:${PORT}/api/health`);
  console.log(`🏢 Companies API: http://localhost:${PORT}/api/v1/companies`);
  console.log(`💼 Drives API: http://localhost:${PORT}/api/v1/drives`);
  console.log(`🎓 Students API: http://localhost:${PORT}/api/v1/students`);
  console.log(`📄 Applications API: http://localhost:${PORT}/api/v1/applications`);
});

// Handle server startup errors (e.g. port collision)
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌ [PORT CONFLICT] Port ${PORT} is already in use by another running process.`);
    console.error(`   To resolve this:`);
    console.error(`   - Check running processes using: Get-NetTCPConnection -LocalPort ${PORT}`);
    console.error(`   - Close the conflicting process terminal or specify a different PORT in backend/.env\n`);
    process.exit(1);
  } else {
    console.error(`\n❌ [SERVER ERROR] Failed to start HTTP server:`, err);
    process.exit(1);
  }
});

// Handle graceful shutdown
const gracefulShutdown = () => {
  console.log('\n🛑 Received shutdown signal. Closing server...');
  server.close(() => {
    console.log('✅ Server closed gracefully.');
    process.exit(0);
  });
};

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);

export default app;
