/**
 * db.js
 * PostgreSQL connection pool.
 * Uses the 'pg' package. All queries use parameterized statements ($1, $2 …)
 * to prevent SQL injection.
 *
 * Install: npm install pg
 *
 * Set these in your backend .env file: THESE ARE JUST PLACEHOLDERS
 *   DB_HOST=localhost
 *   DB_PORT=5432
 *   DB_NAME=indusco
 *   DB_USER=postgres
 *   DB_PASSWORD=yourpassword
 */

import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// No fallback for the password — a missing .env should fail loudly at startup,
// not silently connect (or fail to connect) with a guessable default.
if (!process.env.DB_PASSWORD) {
  throw new Error('DB_PASSWORD is not set. Check your .env file.');
}

const { Pool } = pg;

export const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'DekaDB',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD,
  max: 10,                 // max connections in pool
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Test connection on startup
pool.connect((err, client, release) => {
  if (err) {
    console.error('PostgreSQL connection error:', err.message);
  } else {
    console.log('Connected to PostgreSQL');
    release();
  }
});