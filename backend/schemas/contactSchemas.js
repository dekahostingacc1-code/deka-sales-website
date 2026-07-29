import { z } from 'zod';
import { emailSchema } from './common.js';

export const contactSubmissionSchema = z.object({
  first_name: z.string({ error: 'All fields are required.' }).trim().min(1, 'All fields are required.').max(100, 'Name is too long.'),
  last_name: z.string({ error: 'All fields are required.' }).trim().min(1, 'All fields are required.').max(100, 'Name is too long.'),
  // DB column is varchar(150) — the existing route only ever checked
  // format, never length, so an email over 150 chars would pass here and
  // then hit a raw DB error (500) on insert. .max(150) closes that gap;
  // format still comes from the shared emailSchema regex (confirmed
  // identical to this route's own validateEmail()).
  email: emailSchema.max(150, 'Please enter a valid email address.'),
  message: z.string({ error: 'All fields are required.' }).trim().min(1, 'All fields are required.').max(5000, 'Message is too long.'),
});