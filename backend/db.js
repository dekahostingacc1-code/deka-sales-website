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

const { Pool } = pg;

export const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'DekaDB',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || 'admin',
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