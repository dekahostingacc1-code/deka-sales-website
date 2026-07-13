import { editRequestCreateSchema } from './schemas/editRequestSchemas.js';

const attackPayload = {
  "table_name": "material_requests",
  "record_id": 58,
  "proposed_data": {
    "requested_by": "test67",
    "dept": "Production",
    "date_needed": "2026-07-17",
    "priority": "high",
    "estimated_cost": "6767",
    "status": "waiting for disbursement",
    "created_by_user_id": 999
  },
  "original_data": {
    "requested_by": "test100",
    "dept": "Maintenance",
    "date_needed": "2026-07-15T16:00:00.000Z",
    "priority": "normal",
    "estimated_cost": "4000000.00",
    "status": "waiting for disbursement"
  }
};

const result = editRequestCreateSchema.safeParse(attackPayload);
console.log('success:', result.success);
if (result.success) {
  console.log('DATA (this means it PASSED validation):', JSON.stringify(result.data, null, 2));
} else {
  console.log('ERROR (this means it was REJECTED):', JSON.stringify(result.error.flatten(), null, 2));
}
