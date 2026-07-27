import { z } from 'zod';
import { optionalDateStringSchema } from './common.js';

const projectEmployeeSchema = z.object({
  id: z.coerce.number().int().positive('Invalid employee id.'),
  name: z.string().trim().optional(),
});

const projectMaterialSchema = z.object({
  id: z.coerce.number().int().positive('Invalid material id.'),
  name: z.string().trim().optional(),
  qty: z.string().optional(),
  unit: z.string().trim().optional(),
  sku: z.string().trim().optional(),
});

// employees/materials arrive over the wire as JSON-encoded strings (the
// frontend JSON.stringify()s the array before sending), not raw arrays —
// parse first, then validate the array shape. A malformed string is
// rejected instead of sailing through to the jsonb column untouched.
const jsonArrayField = (itemSchema) => z.preprocess((v) => {
  if (typeof v !== 'string') return v;
  try { return JSON.parse(v); } catch { return v; }
}, z.array(itemSchema)).optional();

export const projectCreateSchema = z.object({
  title: z.string({ error: 'Project title is required.' }).trim().min(1, 'Project title is required.'),
  location: z.string({ error: 'Location is required.' }).trim().min(1, 'Location is required.'),
  client: z.string().trim().optional().nullable(),
  status: z.string().trim().optional(),
  description: z.string().trim().optional().nullable(),
  start_date: optionalDateStringSchema.optional(),
  end_date: optionalDateStringSchema.optional(),
  employees: jsonArrayField(projectEmployeeSchema),
  materials: jsonArrayField(projectMaterialSchema),
});
// Not .partial(): the PUT handler does a full-column SQL SET, same as
// create. title/location required here too — PUT currently has zero
// manual validation, so a missing one hits the NOT NULL constraint and
// surfaces as a raw 500 instead of a clean 400. Closing that gap here.
export const projectUpdateSchema = projectCreateSchema;