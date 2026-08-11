import { z } from 'zod';

//current_password is never validated by shape here - it's checked via
// bcrypt.compare() against the stored hash in the route handler, so any
// non-empty string is a valid attempt; rejection happens at the compare
// step, not the schema.
// new_password's minimum is 8, matching userRoutes.js's validatePassword()
// used for admin-set passwords. Previously 6, which left the 8-character
// admin-side minimum bypassable - a user could immediately weaken an
// admin-set password down to 6 characters via this route. Unified to 8
// so the account's effective password floor is consistent regardless of
// which flow last touched it.
const changePasswordBaseSchema = z.object({
    current_password: z.string({ error: 'Current password is required.' }).min(1, 'Current password is required.'),
    new_password: z.string({ error: 'New password is required.' }).min(8, 'New password must be at least 8 characters.'),
    confirm_password: z.string({ error: 'Password confirmation is required.' }).min(1, 'Password confirmation is required.'),
});

// Cross-field check - Zod can't express "these two fields must match"
// inside a single field definition, so it's a whole-object .refine(),
// same pattern already used for invoices' paid_date/status dependency.
export const changePasswordSchema = changePasswordBaseSchema.refine(
    (data)=> data.new_password === data.confirm_password,
    { message: 'New password and confirmation do not match.', path: ['confirm_password'] }
);