-- ============================================================
-- Deka Sales – Feature Migration
-- Run this against your existing PostgreSQL database
-- ============================================================

-- 1. estimated_cost on material_requests
ALTER TABLE material_requests
  ADD COLUMN IF NOT EXISTS estimated_cost NUMERIC(15,2);

-- 2. created_by_user_id on all operational tables (for edit-permission tracking)
ALTER TABLE material_requests  ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER REFERENCES app_users(id);
ALTER TABLE orders             ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER REFERENCES app_users(id);
ALTER TABLE deliveries         ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER REFERENCES app_users(id);
ALTER TABLE shipments          ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER REFERENCES app_users(id);
ALTER TABLE disbursements      ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER REFERENCES app_users(id);
ALTER TABLE transactions       ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER REFERENCES app_users(id);
ALTER TABLE invoices           ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER REFERENCES app_users(id);

-- 3. branch_id on all operational tables
ALTER TABLE material_requests  ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id);
ALTER TABLE orders             ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id);
ALTER TABLE deliveries         ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id);
ALTER TABLE shipments          ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id);
ALTER TABLE disbursements      ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id);
ALTER TABLE transactions       ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id);
ALTER TABLE invoices           ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id);

-- 4. logistics_status_log — who processed incoming/outgoing records
CREATE TABLE IF NOT EXISTS logistics_status_log (
  id              SERIAL PRIMARY KEY,
  table_name      VARCHAR(50) NOT NULL,  -- 'orders','deliveries','shipments'
  record_id       INTEGER NOT NULL,
  status          VARCHAR(50) NOT NULL,
  processed_by    INTEGER NOT NULL REFERENCES app_users(id),
  processed_name  VARCHAR(100) NOT NULL,
  processed_at    TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 5. edit_requests — approval workflow
CREATE TABLE IF NOT EXISTS edit_requests (
  id              SERIAL PRIMARY KEY,
  table_name      VARCHAR(50)  NOT NULL,
  record_id       INTEGER      NOT NULL,
  requested_by    INTEGER      NOT NULL REFERENCES app_users(id),
  requester_name  VARCHAR(100) NOT NULL,
  proposed_data   JSONB        NOT NULL,
  original_data   JSONB        NOT NULL,
  status          VARCHAR(20)  NOT NULL DEFAULT 'pending',  -- pending | approved | rejected
  reviewed_by     INTEGER      REFERENCES app_users(id),
  reviewed_at     TIMESTAMP,
  created_at      TIMESTAMP    NOT NULL DEFAULT NOW()
);

-- 6. incoming_requests — employee-submitted transactions pending admin approval
CREATE TABLE IF NOT EXISTS incoming_requests (
  id                    SERIAL PRIMARY KEY,
  module                VARCHAR(50)  NOT NULL,   -- 'orders','material_requests', etc.
  ref                   VARCHAR(100),             -- reference number / label
  request_data          JSONB        NOT NULL,    -- full payload to be inserted on approval
  branch_id             INTEGER      REFERENCES branches(id),
  submitted_by_user_id  INTEGER      NOT NULL REFERENCES app_users(id),
  status                VARCHAR(20)  NOT NULL DEFAULT 'pending',  -- pending | approved | rejected
  review_note           TEXT,
  reviewed_by_user_id   INTEGER      REFERENCES app_users(id),
  reviewed_at           TIMESTAMP,
  created_at            TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incoming_requests_status     ON incoming_requests(status);
CREATE INDEX IF NOT EXISTS idx_incoming_requests_branch     ON incoming_requests(branch_id);
CREATE INDEX IF NOT EXISTS idx_incoming_requests_submitted  ON incoming_requests(submitted_by_user_id);

-- ============================================================
-- 7. Chat Feature Tables (v1.0 - append only, no existing tables touched)
-- ============================================================

CREATE TABLE IF NOT EXISTS chat_conversations (
  id          SERIAL    PRIMARY KEY,
  created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_conversation_participants (
  conversation_id  INTEGER NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
  user_id          INTEGER NOT NULL REFERENCES app_users(id)          ON DELETE CASCADE,
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id               SERIAL    PRIMARY KEY,
  conversation_id  INTEGER   NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
  sender_id        INTEGER   NOT NULL REFERENCES app_users(id),
  content          TEXT      NOT NULL,
  is_read          BOOLEAN   NOT NULL DEFAULT false,
  created_at       TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conversation ON chat_messages(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_participants_user     ON chat_conversation_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_sender       ON chat_messages(sender_id);

ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS seen_at TIMESTAMP;

-- ============================================================
-- 8. Stock transfer fields on material_requests
-- ============================================================

ALTER TABLE material_requests ADD COLUMN IF NOT EXISTS request_type      VARCHAR(20);
ALTER TABLE material_requests ADD COLUMN IF NOT EXISTS from_branch        INTEGER REFERENCES branches(id);
ALTER TABLE material_requests ADD COLUMN IF NOT EXISTS to_branch          INTEGER REFERENCES branches(id);
ALTER TABLE material_requests ADD COLUMN IF NOT EXISTS from_branch_label  VARCHAR(100);
ALTER TABLE material_requests ADD COLUMN IF NOT EXISTS to_branch_label    VARCHAR(100);
ALTER TABLE material_requests ADD COLUMN IF NOT EXISTS note               TEXT;

-- ============================================================
-- 9. Channel discussion tables (v2.0)
-- ============================================================

-- Fixed channels: one per branch + one all-chat.
-- branch_id is NULL for the all-chat channel.
CREATE TABLE IF NOT EXISTS channels (
  id            SERIAL       PRIMARY KEY,
  channel_type  VARCHAR(20)  NOT NULL,             -- 'branch' | 'all'
  branch_id     INTEGER      REFERENCES branches(id) ON DELETE CASCADE,
  name          VARCHAR(100) NOT NULL,
  created_at    TIMESTAMP    NOT NULL DEFAULT NOW(),
  UNIQUE (branch_id)                               -- one channel per branch
);

-- Discussion threads inside a channel.
-- Branch-channel discussions start as 'approved'.
-- All-chat discussions from non-admins start as 'pending' until reviewed.
CREATE TABLE IF NOT EXISTS channel_discussions (
  id                  SERIAL       PRIMARY KEY,
  channel_id          INTEGER      NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  created_by_user_id  INTEGER      NOT NULL REFERENCES app_users(id),
  title               VARCHAR(200) NOT NULL,
  status              VARCHAR(20)  NOT NULL DEFAULT 'pending',  -- 'pending' | 'approved' | 'rejected'
  approved_by_user_id INTEGER      REFERENCES app_users(id),
  approved_at         TIMESTAMP,
  created_at          TIMESTAMP    NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMP    NOT NULL DEFAULT NOW()
);

-- Messages within a discussion thread.
CREATE TABLE IF NOT EXISTS channel_messages (
  id             SERIAL    PRIMARY KEY,
  discussion_id  INTEGER   NOT NULL REFERENCES channel_discussions(id) ON DELETE CASCADE,
  sender_id      INTEGER   NOT NULL REFERENCES app_users(id),
  content        TEXT      NOT NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_channel_discussions_channel ON channel_discussions(channel_id, status);
CREATE INDEX IF NOT EXISTS idx_channel_messages_discussion ON channel_messages(discussion_id, created_at);

-- Seed all-chat channel (idempotent)
INSERT INTO channels (channel_type, branch_id, name)
SELECT 'all', NULL, 'All Chat'
WHERE  NOT EXISTS (SELECT 1 FROM channels WHERE channel_type = 'all');

-- Seed one branch channel per active branch (idempotent — skips branches already seeded)
INSERT INTO channels (channel_type, branch_id, name)
SELECT 'branch', b.id, b.branch_name || ' Channel'
FROM   branches b
WHERE  b.is_active = true
  AND  NOT EXISTS (SELECT 1 FROM channels WHERE branch_id = b.id);

-- ============================================================
-- 10. Discussion read-state table (v2.2)
-- ============================================================

-- Tracks the furthest message each user has read in a discussion.
-- Used for "Seen by X / Y" display and unread indicators.
-- last_read_message_id uses GREATEST on upsert so it never goes backwards.
CREATE TABLE IF NOT EXISTS discussion_read_states (
  user_id               INTEGER   NOT NULL REFERENCES app_users(id)          ON DELETE CASCADE,
  discussion_id         INTEGER   NOT NULL REFERENCES channel_discussions(id) ON DELETE CASCADE,
  last_read_message_id  INTEGER   REFERENCES channel_messages(id)            ON DELETE SET NULL,
  last_read_at          TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, discussion_id)
);

CREATE INDEX IF NOT EXISTS idx_disc_read_states_discussion ON discussion_read_states(discussion_id);

-- ============================================================
-- 11. Approval audit trail columns (v2.5)
-- ============================================================

-- material_requests: record who approved, when, and which incoming_request triggered it
ALTER TABLE material_requests ADD COLUMN IF NOT EXISTS approved_by_user_id INTEGER REFERENCES app_users(id);
ALTER TABLE material_requests ADD COLUMN IF NOT EXISTS approved_at          TIMESTAMP;
ALTER TABLE material_requests ADD COLUMN IF NOT EXISTS incoming_request_id  INTEGER REFERENCES incoming_requests(id);

-- disbursements: same traceability — link back to the fund_request approval
ALTER TABLE disbursements     ADD COLUMN IF NOT EXISTS approved_by_user_id INTEGER REFERENCES app_users(id);
ALTER TABLE disbursements     ADD COLUMN IF NOT EXISTS approved_at          TIMESTAMP;
ALTER TABLE disbursements     ADD COLUMN IF NOT EXISTS incoming_request_id  INTEGER REFERENCES incoming_requests(id);

-- ============================================================
-- 12. Warehouse stock audit trail (v2.9)
-- ============================================================

-- updated_at: auto-set to NOW() on every write (insert or update).
-- Backfills existing rows to the current timestamp so the column is never null.
ALTER TABLE stocks ADD COLUMN IF NOT EXISTS updated_at             TIMESTAMP NOT NULL DEFAULT NOW();
ALTER TABLE stocks ADD COLUMN IF NOT EXISTS last_modified_by_user_id INTEGER REFERENCES app_users(id);

-- Backfill updated_at for existing rows that pre-date this migration.
UPDATE stocks SET updated_at = NOW() WHERE updated_at IS NULL;

-- ============================================================
-- 13. Payment fields on material_requests (v2.11)
-- ============================================================

ALTER TABLE material_requests ADD COLUMN IF NOT EXISTS payment_mode    VARCHAR(50);
ALTER TABLE material_requests ADD COLUMN IF NOT EXISTS payment_details JSONB;
ALTER TABLE material_requests ADD COLUMN IF NOT EXISTS terms_accepted  BOOLEAN NOT NULL DEFAULT FALSE;


ALTER TABLE material_requests
ALTER COLUMN status TYPE VARCHAR(100);

-- ============================================================
-- 14. Receive tracking on shipments (v3.5)
-- ============================================================

ALTER TABLE shipments ADD COLUMN IF NOT EXISTS received_by_user_id INTEGER REFERENCES app_users(id);
ALTER TABLE shipments ADD COLUMN IF NOT EXISTS received_at TIMESTAMP;

-- ============================================================
-- 15. Shipping method columns on shipments (v4.0)
-- ============================================================

ALTER TABLE shipments ADD COLUMN IF NOT EXISTS ship_type        VARCHAR(20);
ALTER TABLE shipments ADD COLUMN IF NOT EXISTS lalamove_link    TEXT;
ALTER TABLE shipments ADD COLUMN IF NOT EXISTS bus_company      VARCHAR(100);
ALTER TABLE shipments ADD COLUMN IF NOT EXISTS bus_number       VARCHAR(50);
ALTER TABLE shipments ADD COLUMN IF NOT EXISTS shipping_number  VARCHAR(100);
ALTER TABLE shipments ADD COLUMN IF NOT EXISTS conductor_phone  VARCHAR(30);

-- ============================================================
-- 16. Accounting role (v4.12)
-- ============================================================
-- Inserts the 'accounting' role into the roles table if it does
-- not already exist. Uses the description column only if the
-- roles table has it (safe to omit if it doesn't).
-- After running this, use the Admin > Account Management UI
-- (or the SQL below) to assign role_id to existing users.
-- ============================================================

INSERT INTO roles (role_name)
SELECT 'accounting'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE role_name = 'accounting');

-- To assign an existing user to the accounting role, run:
--   UPDATE app_users
--   SET role_id = (SELECT id FROM roles WHERE role_name = 'accounting')
--   WHERE email = 'user@example.com';

-- ============================================================
-- 17. Audit log table (v4.14)
-- ============================================================
-- Append-only. No UPDATE or DELETE ever touches this table.
-- Populated via the logAudit() helper in auditHelper.js.
-- ============================================================

CREATE TABLE IF NOT EXISTS audit_logs (
  id                    SERIAL       PRIMARY KEY,
  action                VARCHAR(30)  NOT NULL,   -- 'create' | 'update' | 'approve' | 'reject' | 'deactivate' | 'reset_password'
  category              VARCHAR(50)  NOT NULL,   -- e.g. 'material_request', 'stock', 'user', 'shipment'
  entity_type           VARCHAR(50)  NOT NULL,   -- DB table name
  entity_id             INTEGER,                 -- PK of affected row (NULL for bulk/system actions)
  description           TEXT         NOT NULL,   -- human-readable summary
  performed_by_user_id  INTEGER      REFERENCES app_users(id) ON DELETE SET NULL,
  branch_id             INTEGER      REFERENCES branches(id)  ON DELETE SET NULL,
  metadata              JSONB,                   -- optional extra details (ref, status, amounts, etc.)
  created_at            TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity       ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_performed_by ON audit_logs(performed_by_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_branch       ON audit_logs(branch_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at   ON audit_logs(created_at DESC);

-- ============================================================
-- 18. Notifications (v4.16)
-- ============================================================
-- Persistent per-user notifications delivered via DB + WebSocket.
-- Records are never deleted — only marked is_read.
-- ============================================================

CREATE TABLE IF NOT EXISTS notifications (
  id           SERIAL       PRIMARY KEY,
  user_id      INTEGER      NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  title        VARCHAR(200) NOT NULL,
  message      TEXT         NOT NULL,
  category     VARCHAR(50)  NOT NULL,  -- 'approval' | 'shipment' | 'disbursement' | 'request'
  entity_type  VARCHAR(50),            -- DB table name for the related record
  entity_id    INTEGER,                -- PK of the related record
  is_read      BOOLEAN      NOT NULL DEFAULT false,
  created_at   TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user    ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC);

-- ============================================================
-- 19. Project deployment link on shipments (v4.28)
-- ============================================================
-- Links a shipment created by a material deployment to its project.
-- Used to filter incoming shipment visibility: only employees listed in
-- projects.employees (as [{id, name}] JSONB) can see/receive the shipment.
-- ============================================================
ALTER TABLE shipments ADD COLUMN IF NOT EXISTS project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL;

-- ============================================================
-- 20. Contact form submissions (v4.36)
-- ============================================================
-- Public-facing contact form on the marketing website (website/). No auth —
-- anyone can submit. ip_address is stored for spam/abuse triage alongside
-- the IP-based rate limiting on the submit endpoint.
-- ============================================================

CREATE TABLE IF NOT EXISTS contact_submissions (
  id          SERIAL       PRIMARY KEY,
  first_name  VARCHAR(100) NOT NULL,
  last_name   VARCHAR(100) NOT NULL,
  email       VARCHAR(150) NOT NULL,
  message     TEXT         NOT NULL,
  ip_address  VARCHAR(45),
  created_at  TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_submissions_created_at ON contact_submissions(created_at DESC);