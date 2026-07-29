import { z } from 'zod';

// Deliberately NOT using the shared emailSchema here (unlike userRoutes.js
// and contactRoutes.js) — login's email is an opaque lookup/comparison
// value, never persisted or format-enforced by this route today. Matching
// the existing behavior exactly: a plain truthy check, one combined
// message for either field, same as the route's own `!email || !password`.
// Format-validating would be new behavior (failing fast on malformed input
// before bcrypt.compare), not just re-encoding what's already there.
export const loginSchema = z.object({
  email: z.string({ error: 'Email and password are required.' }).min(1, 'Email and password are required.'),
  password: z.string({ error: 'Email and password are required.' }).min(1, 'Email and password are required.'),
});