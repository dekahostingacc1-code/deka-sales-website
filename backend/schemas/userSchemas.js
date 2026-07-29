import { z } from 'zod';
import { emailSchema, passwordSchema } from './common.js';

// Shape-only (positive integer) - same "shape, not existence" precedent
// used for stock_transfer's stock_id. An invalid/nonexistent branch_id
// still surfaces as a DB foreign-key error today, unchanged by this pass.
const branchIDsSchema = z.array(z.coerce.number().int().positive('Invalid branch id.')).min(1, 'At least one branch is required.');

export const userCreateSchema = z.object({
    username: z.string({ error: 'Username is required.'}).trim().min(1, 'Username is required.'),
    email: emailSchema,
    password: passwordSchema,
    // required and shape-checked (positive integer) only, same "shape not existence"
    // reasoning as branch_ids above - an invalid role_id still
    // surfaces as a DB foreign-key error today, unchanged here.
    role_id: z.coerce.number({ error: 'Role is required.'}).int().positive('Role is required.'),
    branch_ids: branchIDsSchema,
    // Plain z.boolean(), not z.coerce.boolean() - this is a JSON body, so
    // is_active arrives as a real boolean already, and z.coerce.boolean()
    // would be actively wrong here: it treats ANY non-empty string
    // (including the string "false") as true. Optional, matching the DB
    // column's own default of true.
    is_active: z.boolean().optional(),
});
// Same shape as Create minus password - PUT never writes password_hash
// at all (POST /:id/reset-password is the only route that does), so
// there's no password field to validate here, not an oversight.
export const userUpdateSchema = userCreateSchema.omit({ password: true });

// Used by POST /:id/reset-password - reuses the same 8-character rule 
// create/update already enforce via passwordSchema.
export const resetPasswordSchema = z.object({
    password: passwordSchema,
});