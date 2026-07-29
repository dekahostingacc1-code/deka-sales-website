/**
 * contactRoutes.js
 * POST /api/contact — public contact form submission (website/src/pages/Contact.jsx).
 *
 * No auth — anyone on the public marketing site can submit. Since this is an
 * unauthenticated write endpoint, it's rate-limited and validated the same way
 * the login endpoint is, to guard against spam/abuse.
 */

import express from 'express';
import rateLimit from 'express-rate-limit';
import { pool } from './db.js';
import { validate } from './middleware/validate.js';
import { contactSubmissionSchema } from './schemas/contactSchemas.js';

const router = express.Router();

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Looser than the login limiter (a genuine visitor submits once, maybe retries) —
// budget is sized to deter scripted spam, not normal use.
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 5,                 // 5 submissions per IP per window
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many submissions from this network. Please try again later.' },
});

// ── POST /api/contact ─────────────────────────────────────────────────────────
router.post('/', contactLimiter, validate(contactSubmissionSchema, 'body'), async (req, res) => {
  const { first_name, last_name, email, message } = req.body || {};

  if (!first_name?.trim() || !last_name?.trim() || !email?.trim() || !message?.trim()) {
    return res.status(400).json({ message: 'All fields are required.' });
  }
  if (!validateEmail(email)) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }
  if (first_name.length > 100 || last_name.length > 100) {
    return res.status(400).json({ message: 'Name is too long.' });
  }
  if (message.length > 5000) {
    return res.status(400).json({ message: 'Message is too long.' });
  }

  try {
    await pool.query(
      `INSERT INTO contact_submissions (first_name, last_name, email, message, ip_address)
       VALUES ($1, $2, $3, $4, $5)`,
      [first_name.trim(), last_name.trim(), email.trim().toLowerCase(), message.trim(), req.ip]
    );
    return res.status(201).json({ message: 'Message sent successfully.' });
  } catch (err) {
    console.error('Contact submission error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

export default router;

