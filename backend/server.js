import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Route imports
import studentsRouter from './routes/students.js';
import coursesRouter from './routes/courses.js';
import attendanceRouter from './routes/attendance.js';
import analyticsRouter from './routes/analytics.js';
import reportsRouter from './routes/reports.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging in non-test environments
if (process.env.NODE_ENV !== 'test') {
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`);
    });
    next();
  });
}

// System Health Check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'ONLINE',
    system: 'AttendEase Student Attendance Management System',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    node_version: process.version
  });
});

// Mount API Modules
app.use('/api/students', studentsRouter);
app.use('/api/courses', coursesRouter);
app.use('/api/attendance', attendanceRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/reports', reportsRouter);

// Serve frontend static files
const frontendDir = path.join(projectRoot, 'frontend');
if (fs.existsSync(frontendDir)) {
  app.use(express.static(frontendDir));
}

// Fallback route for root access
app.get('/', (req, res) => {
  const indexHtml = path.join(frontendDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    res.sendFile(indexHtml);
  } else {
    res.json({
      message: 'AttendEase API is running. Frontend index.html will be served here.'
    });
  }
});

// API 404 Handler for unmatched /api routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `API endpoint '${req.originalUrl}' does not exist.`
    }
  });
});

// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('[AttendEase Error Handler]:', err.stack || err);
  res.status(err.status || 500).json({
    success: false,
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected error occurred on the server.'
    }
  });
});

// Start listening if executed directly
const isDirectRun = process.argv[1] && (
  process.argv[1] === fileURLToPath(import.meta.url) ||
  process.argv[1].endsWith('server.js')
);

if (process.env.NODE_ENV !== 'test' && isDirectRun) {
  app.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(`🚀 AttendEase Server active at: http://localhost:${PORT}`);
    console.log(`📚 Health check endpoint:      http://localhost:${PORT}/api/health`);
    console.log(`🖥️ Frontend directory:         ${frontendDir}`);
    console.log(`=======================================================`);
  });
}

export default app;
