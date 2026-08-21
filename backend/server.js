/**
 * server.js
 * Express backend entry point.
 *
 * Install all backend dependencies:
 *   npm install express pg bcrypt jsonwebtoken dotenv cors
 *   npm install -D nodemon
 *
 * Add to backend package.json scripts:
 *   "dev": "nodemon server.js"
 *   "start": "node server.js"
 *
 * Also add "type": "module" to backend package.json for ES module imports.
 *
 * Backend .env file (create in /backend folder):
 *   PORT=4000
 *   DB_HOST=localhost
 *   DB_PORT=5432
 *   DB_NAME=dekadb
 *   DB_USER=postgres
 *   DB_PASSWORD=yourpassword
 *   JWT_SECRET=replace_this_with_a_long_random_secret
 *   CSRF_SECRET=replace_this_with_a_different_long_random_secret
 *   FRONTEND_URL=http://localhost:5173
 *   WEBSITE_URL=http://localhost:3000
 */
import { createServer } from 'node:http';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import authRoutes from './authRoutes.js';
import userRoutes from './userRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import chatRoutes from './chatRoutes.js';
import channelRoutes from './channelRoutes.js';
import contactRoutes from './contactRoutes.js';
import { registerChatSocket } from './chatSocket.js';
import { registerChannelSocket } from './channelSocket.js';
import { setIO } from './notificationHelper.js';

dotenv.config();

// No fallback — there's no safe default for a signing secret, even locally.
// Missing this should crash at boot, not fail silently on the first login
// attempt (same reasoning as the DB_PASSWORD guard in db.js).
if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is not set. Check your .env file.');
}

// Same reasoning — signs the CSRF token (see csrfProtection.js), no safe default.
if (!process.env.CSRF_SECRET) {
  throw new Error('CSRF_SECRET is not set. Check your .env file.');
}

const app = express();
const PORT = process.env.PORT || 4000;

// Unlike JWT_SECRET, FRONTEND_URL/WEBSITE_URL have safe, correct defaults for
// local dev (below) — they only need to be required in production, where a
// missing value would silently leave the CORS allow-list pointed at localhost
// instead of the real deployed frontend, with no error, just requests that
// never work.
if (process.env.NODE_ENV === 'production' && (!process.env.FRONTEND_URL || !process.env.WEBSITE_URL)) {
  throw new Error('FRONTEND_URL and WEBSITE_URL must be set in production. Check your environment configuration.');
}

// Two separate frontends call this API: the employee system app (needs
// cookies for auth) and the public marketing website (contact form only,
// no auth). Both need to be in the CORS allow-list.
const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:5173', // system (employee) app
  process.env.WEBSITE_URL  || 'http://localhost:3000',  // public marketing site
  'https://deka-sales-portal.vercel.app'
];

// Trust the first reverse-proxy hop (Railway/Render) so req.ip reflects the
// real client IP from X-Forwarded-For instead of the proxy's own address.
// Required for IP-based rate limiting (see rateLimiters.js) to work correctly.
app.set('trust proxy', 1);

// Wrap Express in a native http.Server.
// Previously the server was created implicitly inside app.listen().
// We need an explicit reference so Socket.IO can share the same port.
const httpServer = createServer(app);

// ── Socket.IO ──────────────────────────────────────────────────────────────────
// Attach Socket.IO to the http server with the same CORS origin as the REST API.
// The chat socket handlers (auth middleware + event listeners) live in chatSocket.js.
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  },
});

registerChatSocket(io);
registerChannelSocket(io);

// Inject the io instance into the notification helper so it can emit
// real-time events to connected users from within REST route handlers.
setIO(io);

// ── Express Middleware ─────────────────────────────────────────────────────────
// helmet() defaults are fine here — this is a pure JSON API (no HTML pages
// rendered by this server), so the default CSP/HSTS/etc. headers are just a
// baseline hardening layer with nothing to conflict with.

// app.use(cors({
//   origin(origin, callback) {
//     // No origin header (e.g. curl, server-to-server) — allow.
//     // Disallowed origins get `allow: false`, not a thrown error — the cors
//     // package just omits the CORS headers (browser blocks it client-side)
//     // instead of surfacing a 500 with a stack trace.
//     callback(null, !origin || allowedOrigins.includes(origin));
//   },
//   credentials: true,
// }));

app.use(cors({
  origin(origin, callback) {
    // Allow requests with no origin (like mobile apps, curl, server-to-server)
    callback(null, !origin || allowedOrigins.includes(origin));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token']
}));

app.use(express.json());
app.use(cookieParser());

app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));


// ── Routes ─────────────────────────────────────────────────────────────────────
// dashboardRoutes has a blanket requireAuth on everything under its '/api' mount
// (dashboardRoutes.js:22) — since Express matches app.use() prefixes in
// registration order, any route meant to be reached without auth (or with its
// own separate auth) must be registered BEFORE the '/api' dashboardRoutes mount
// below, or that blanket middleware intercepts it first.
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);

// Convenience aliases for roles/branches (used by UserManagement dropdown)
app.use('/api/roles', userRoutes);
app.use('/api/branches', userRoutes);

// Public contact form (marketing website — no auth). Must stay registered
// before dashboardRoutes — see note above.
app.use('/api/contact', contactRoutes);

// Health check — hosting platforms (Railway/Render) poll this to decide if the
// instance is alive. Must stay registered before dashboardRoutes — see note above.
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Dashboard, profile, and all module CRUD routes
app.use('/api', dashboardRoutes);

// Chat REST endpoints (conversation list, message history, read receipts)
app.use('/api/chat', chatRoutes);

// Channel + discussion REST endpoints
app.use('/api/channels', channelRoutes);

// ── Error handler ────────────────────────────────────────────────────────────
// Catches errors passed via next(err) anywhere upstream (e.g. doubleCsrfProtection's
// invalidCsrfTokenError) and returns clean JSON instead of Express's default HTML
// error page, which dumps a full stack trace — including local file paths — in
// non-production environments. Must be registered last (4-arg signature is what
// tells Express this is an error handler, not regular middleware).
app.use((err, req, res, next) => {
  if (err.code === 'EBADCSRFTOKEN') {
    return res.status(403).json({ message: 'Invalid or missing CSRF token. Please refresh and try again.' });
  }
  console.error('Unhandled error:', err);
  return res.status(err.status || err.statusCode || 500).json({ message: 'Internal server error.' });
});

// ── Start ──────────────────────────────────────────────────────────────────────
// httpServer.listen() instead of app.listen() — same port, Socket.IO included.
httpServer.listen(PORT, () => {
  console.log(`🚀 Backend running on http://localhost:${PORT}`);
  console.log(`🔌 Socket.IO ready on ws://localhost:${PORT}`);
});