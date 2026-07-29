import { z } from 'zod';

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive('Invalid id.'),
});

// Matches the isValidDate() helper duplicated across dashboardRoutes.js —
// most resources have at least one date field validated the same way.
export const dateStringSchema = z.string({ error: 'Valid date is required.' }).refine(
  (v) => !isNaN(Date.parse(v)),
  { message: 'Valid date is required.' }
);

// For optional date fields. Plain dateStringSchema.optional() rejects '' as
// an invalid date — but '' is exactly what an empty HTML date input sends,
// and several routes' existing behavior treats a not-provided optional date
// as null, not an error. Normalizes '' and undefined to null before
// validating, so "not provided" and "explicitly cleared" both pass as null,
// while a genuinely malformed date string (e.g. typo'd) still rejects.
export const optionalDateStringSchema = z.preprocess(
  (v) => (v === '' || v === undefined ? null : v),
  z.string().refine((v) => !isNaN(Date.parse(v)), { message: 'Valid date is required.' }).nullable()
);

// emailSchema / passwordSchema land here once userRoutes.js and
// contactRoutes.js are migrated (their duplicated validateEmail/validatePassword
// helpers will be replaced by these).

// Matches validateEmail() duplicated across userRoutes.js/contactRoutes.js
// same regex in both, extracted here so both can share one definition
// instead of two copies drifting apart over time.
export const emailSchema = z.string({ error: 'Valid email is required.' })
  .trim()
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Valid email is required.');

// Matches validatePassword() in userRoutes.js (admin-created/admin-reset
// passwords) - an 8-character minimum. Deliberately NOT shared with 
// profileSchemas.js's changePasswordSchema, which keeps its own
// pre-existing 6-character minimum for self-service password changes -
// the two routes have always enforced different minimums; this preserves
// that instead of silently unifying them.
export const passwordSchema = z.string({ error: 'Password must be at least 8 characters.' }).min(8, 'Password must be at least 8 characters.');
