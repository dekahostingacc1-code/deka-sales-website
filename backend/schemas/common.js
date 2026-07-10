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

// emailSchema / passwordSchema land here once userRoutes.js and
// contactRoutes.js are migrated (their duplicated validateEmail/validatePassword
// helpers will be replaced by these).
