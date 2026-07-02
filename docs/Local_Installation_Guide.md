# Deka Sales Website System V4
## Local Installation Guide

**Version:** 4.0  
**Date:** May 2026  
**Audience:** Developers, IT Administrators, Capstone Evaluators

---

## Table of Contents

1. [System Requirements](#1-system-requirements)
2. [Repository Structure](#2-repository-structure)
3. [Step 1 — Install Prerequisites](#3-step-1--install-prerequisites)
4. [Step 2 — Clone the Repository](#4-step-2--clone-the-repository)
5. [Step 3 — PostgreSQL Database Setup](#5-step-3--postgresql-database-setup)
6. [Step 4 — Backend Setup](#6-step-4--backend-setup)
7. [Step 5 — Employee System Frontend Setup](#7-step-5--employee-system-frontend-setup)
8. [Step 6 — Public Website Frontend Setup](#8-step-6--public-website-frontend-setup)
9. [Step 7 — Run All Services](#9-step-7--run-all-services)
10. [Environment Variables Reference](#10-environment-variables-reference)
11. [Database Schema Reference](#11-database-schema-reference)
12. [Default Accounts & Seed Data](#12-default-accounts--seed-data)
13. [Verification Checklist](#13-verification-checklist)
14. [Troubleshooting & Common Errors](#14-troubleshooting--common-errors)
15. [Development Workflow Notes](#15-development-workflow-notes)

---

## 1. System Requirements

| Requirement | Minimum Version | Notes |
|---|---|---|
| **Node.js** | v18.0.0 | v20 LTS recommended |
| **npm** | v9.0.0 | Comes with Node.js |
| **PostgreSQL** | v14.0 | v16 recommended |
| **Git** | v2.30 | For cloning the repo |
| **OS** | Windows 10 / macOS 12 / Ubuntu 20.04 | |
| **RAM** | 4 GB | 8 GB recommended |
| **Browser** | Chrome 110+ / Firefox 110+ / Edge 110+ | For testing the UI |

---

## 2. Repository Structure

```
Deka-Sales-Website-System-V4/
├── backend/               # Node.js + Express API server (port 4000)
│   ├── server.js          # Entry point
│   ├── db.js              # PostgreSQL connection pool
│   ├── authRoutes.js      # Authentication endpoints
│   ├── authMiddleware.js  # JWT + role guards
│   ├── dashboardRoutes.js # All operational CRUD endpoints
│   ├── chatRoutes.js      # 1-to-1 chat REST
│   ├── chatSocket.js      # Socket.IO chat handlers
│   ├── channelRoutes.js   # Channel discussion REST
│   ├── channelSocket.js   # Socket.IO channel handlers
│   ├── userRoutes.js      # User management (admin)
│   ├── notificationHelper.js
│   ├── auditHelper.js
│   ├── migrations.sql     # Incremental DB migrations
│   ├── package.json
│   └── .env               # Backend environment config (create this)
│
├── system/                # Employee portal (React + Vite, port 5173)
│   ├── src/
│   │   ├── app/
│   │   │   ├── App.jsx
│   │   │   ├── routes.jsx
│   │   │   ├── pages/
│   │   │   ├── components/
│   │   │   └── services/
│   │   └── main.jsx
│   ├── package.json
│   └── .env               # Frontend environment config (create this)
│
├── website/               # Public marketing website (React + Vite, port 3000)
│   ├── src/
│   ├── package.json
│   └── (no .env required)
│
├── DekaDB.sql             # Initial database schema + seed data
└── docs/                  # This documentation folder
```

---

## 3. Step 1 — Install Prerequisites

### 3.1 Install Node.js

Download and install Node.js from the official website:

```
https://nodejs.org/en/download
```

Verify the installation:

```bash
node --version
# Expected output: v18.x.x or higher

npm --version
# Expected output: 9.x.x or higher
```

### 3.2 Install PostgreSQL

Download and install PostgreSQL from:

```
https://www.postgresql.org/download/
```

During the PostgreSQL installation wizard:

- Set the **superuser (postgres) password** to `admin` *(to match the default `.env` configuration, or use a different password and update `.env` accordingly)*
- Keep the default port: **5432**
- Include **pgAdmin** if you want a graphical database manager

Verify the installation:

```bash
psql --version
# Expected output: psql (PostgreSQL) 14.x or higher
```

> **Windows users:** Add PostgreSQL's `bin` folder to your system `PATH` if `psql` is not recognized. The default location is:  
> `C:\Program Files\PostgreSQL\<version>\bin`

---

## 4. Step 2 — Clone the Repository

```bash
git clone <repository-url>
cd Deka-Sales-Website-System-V4
```

Or extract the project from the provided archive and navigate into the folder:

```bash
cd Deka-Sales-Website-System-V4
```

---

## 5. Step 3 — PostgreSQL Database Setup

### 5.1 Create the Database

Open a terminal and connect to PostgreSQL as the superuser:

```bash
psql -U postgres
```

Enter the postgres password when prompted. Then create the database:

```sql
CREATE DATABASE "DekaDB";
\q
```

### 5.2 Load the Initial Schema

From the project root directory, load the base schema and seed data:

```bash
psql -U postgres -d DekaDB -f DekaDB.sql
```

This creates all 32 tables, indexes, triggers, and initial seed data (roles, branches, default admin user).

### 5.3 Run Migrations

After loading the base schema, apply the incremental migrations:

```bash
psql -U postgres -d DekaDB -f backend/migrations.sql
```

The migrations file contains 20 steps that add features including:
- Audit log tables
- Notification system
- Channels and discussions
- Discussion read states
- Branch column additions
- Stock status triggers
- Contact form submissions

> **Idempotency:** All migration steps use `CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, and similar guards. It is safe to re-run this file without risk of data loss.

### 5.4 Verify the Database

Connect to the database and check that all tables exist:

```bash
psql -U postgres -d DekaDB
```

```sql
\dt
```

You should see approximately 32 tables listed, including:
`app_users`, `branches`, `roles`, `material_requests`, `orders`, `deliveries`, `shipments`, `disbursements`, `transactions`, `invoices`, `stocks`, `notifications`, `audit_logs`, `channels`, `channel_discussions`, `chat_conversations`, `chat_messages`, and others.

```sql
\q
```

---

## 6. Step 4 — Backend Setup

### 6.1 Install Dependencies

```bash
cd backend
npm install
```

### 6.2 Create the Environment File

In the `backend/` directory, create a file named `.env`:

```bash
# Windows (Command Prompt)
copy NUL .env

# Windows (PowerShell)
New-Item .env

# macOS / Linux
touch .env
```

Paste the following content into `backend/.env` and adjust values as needed:

```env
# Server
PORT=4000

# PostgreSQL
DB_HOST=localhost
DB_PORT=5432
DB_NAME=DekaDB
DB_USER=postgres
DB_PASSWORD=admin

# JWT — Replace with a long, random string in production
JWT_SECRET=your_very_long_random_secret_key_at_least_64_characters_long_here

# Frontend origin (for CORS)
FRONTEND_URL=http://localhost:5173
```

> **Security Note:** The `JWT_SECRET` must be a long, unpredictable string. For production, generate one using:
> ```bash
> node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
> ```
> Never commit the `.env` file to version control.

### 6.3 Start the Backend Server

**Development mode** (auto-restarts on file changes):

```bash
npm run dev
```

**Production mode:**

```bash
npm start
```

**Expected startup output:**

```
Connected to PostgreSQL
Socket.IO ready on ws://localhost:4000
Server running on http://localhost:4000
```

The backend API is now available at:

```
http://localhost:4000/api
```

Health check endpoint:

```
GET http://localhost:4000/api/health
→ { "status": "ok" }
```

---

## 7. Step 5 — Employee System Frontend Setup

### 7.1 Install Dependencies

Open a new terminal window:

```bash
cd system
npm install
```

### 7.2 Create the Environment File

In the `system/` directory, create a file named `.env`:

```env
VITE_API_URL=http://localhost:4000/api
```

### 7.3 Start the Development Server

```bash
npm run dev
```

**Expected output:**

```
  VITE v7.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

The Employee System is now accessible at:

```
http://localhost:5173
```

---

## 8. Step 6 — Public Website Frontend Setup

### 8.1 Install Dependencies

Open a new terminal window:

```bash
cd website
npm install
```

### 8.2 Start the Development Server

```bash
npm run dev
```

**Expected output:**

```
  VITE v7.x.x  ready in xxx ms

  ➜  Local:   http://localhost:3000/
```

The public website is accessible at:

```
http://localhost:3000
```

> The website does not require an `.env` file — it contains only static content with no backend API calls.

---

## 9. Step 7 — Run All Services

You need **three separate terminal windows** running simultaneously for full functionality:

| Terminal | Directory | Command | Service URL |
|---|---|---|---|
| Terminal 1 | `backend/` | `npm run dev` | `http://localhost:4000` |
| Terminal 2 | `system/` | `npm run dev` | `http://localhost:5173` |
| Terminal 3 | `website/` | `npm run dev` | `http://localhost:3000` |

### Quick Start Summary

```bash
# Terminal 1 — Backend
cd backend && npm run dev

# Terminal 2 — Employee System
cd system && npm run dev

# Terminal 3 — Public Website
cd website && npm run dev
```

---

## 10. Environment Variables Reference

### Backend (`backend/.env`)

| Variable | Default | Required | Description |
|---|---|---|---|
| `PORT` | `4000` | No | Port the Express server listens on |
| `DB_HOST` | `localhost` | Yes | PostgreSQL server hostname |
| `DB_PORT` | `5432` | Yes | PostgreSQL port |
| `DB_NAME` | `DekaDB` | Yes | Database name |
| `DB_USER` | `postgres` | Yes | PostgreSQL username |
| `DB_PASSWORD` | `admin` | Yes | PostgreSQL password |
| `JWT_SECRET` | — | **Yes** | Secret for signing JWT tokens; must be a long random string |
| `FRONTEND_URL` | `http://localhost:5173` | Yes | Allowed CORS origin for the employee system |

### Employee System (`system/.env`)

| Variable | Default | Required | Description |
|---|---|---|---|
| `VITE_API_URL` | `http://localhost:4000/api` | Yes | Base URL of the backend API |

### Public Website (`website/`)

No environment variables are required.

---

## 11. Database Schema Reference

### Key Tables

| Table | Purpose |
|---|---|
| `app_users` | User accounts (email, password hash, role, active status, login tracking) |
| `roles` | Role definitions: `admin`, `accounting`, `staff` |
| `user_branches` | Junction table linking users to branches |
| `branches` | Branch records (code, name, address, city) |
| `material_requests` | Stock/fund requests with approval tracking |
| `orders` | Incoming vendor orders |
| `deliveries` | Incoming supplier deliveries |
| `shipments` | Outgoing shipments (Lalamove or bus) |
| `disbursements` | Fund transfer records |
| `transactions` | Accounting entries (income/expense) |
| `invoices` | Billing documents |
| `stocks` | Warehouse inventory by branch |
| `incoming_requests` | Pre-approval queue for employee submissions |
| `edit_requests` | Staff-requested changes pending admin approval |
| `audit_logs` | Immutable system activity trail |
| `notifications` | Per-user persistent alerts |
| `channels` | Group communication channels per branch |
| `channel_discussions` | Discussion threads within channels |
| `channel_messages` | Messages in discussion threads |
| `chat_conversations` | 1-to-1 conversation records |
| `chat_messages` | Messages in conversations |
| `projects` | Deployment/operational projects |
| `logistics_status_log` | Status change history for logistics records |
| `budget_data` | Monthly budget vs actual figures |

### Triggers

| Trigger | Table | Action |
|---|---|---|
| `update_stock_status()` | `stocks` | Automatically sets `status` to `ok`, `low`, or `out_of_stock` based on `qty` vs `min_qty` whenever a row is inserted or updated |

---

## 12. Default Accounts & Seed Data

After loading `DekaDB.sql`, the following default data is available:

### Roles

| Role Name | Access Level |
|---|---|
| `admin` | Full system access |
| `accounting` | Financial and approval access |
| `staff` | Branch-scoped operational access |

### Default Admin Account

The seed data creates an initial admin user. Check `DekaDB.sql` for the default credentials, or log in as:

| Field | Value |
|---|---|
| **Email** | *(see DekaDB.sql seed data)* |
| **Password** | *(see DekaDB.sql seed data)* |
| **Role** | `admin` |

> **Important:** Change the default admin password immediately after your first login using the **Profile → Change Password** feature.

### Default Branches

Branches are seeded from the SQL dump. Verify available branches with:

```sql
SELECT branch_code, branch_name, city FROM branches;
```

---

## 13. Verification Checklist

Use this checklist to confirm a successful local installation:

### Backend

- [ ] `npm install` completes without errors in `backend/`
- [ ] `backend/.env` file exists with all required variables
- [ ] `npm run dev` prints: `Connected to PostgreSQL`
- [ ] `npm run dev` prints: `Server running on http://localhost:4000`
- [ ] `GET http://localhost:4000/api/health` returns `{ "status": "ok" }`

### Database

- [ ] `DekaDB.sql` loaded without errors
- [ ] `backend/migrations.sql` loaded without errors
- [ ] All 32 tables exist (`\dt` in psql shows full table list)
- [ ] `SELECT COUNT(*) FROM roles;` returns at least 3 rows
- [ ] `SELECT COUNT(*) FROM app_users;` returns at least 1 row (default admin)

### Employee System Frontend

- [ ] `npm install` completes without errors in `system/`
- [ ] `system/.env` file exists with `VITE_API_URL`
- [ ] `npm run dev` starts on port 5173
- [ ] `http://localhost:5173/login` loads the login form
- [ ] Logging in with admin credentials redirects to `/admin/users`
- [ ] Dashboard loads with module cards and charts

### Public Website

- [ ] `npm install` completes without errors in `website/`
- [ ] `npm run dev` starts on port 3000
- [ ] `http://localhost:3000` loads the home page

### Feature Verification

- [ ] Login and JWT token stored in browser localStorage
- [ ] Dashboard charts render with data
- [ ] Create a Material Request — appears in Incoming Request Queue
- [ ] Approve the request — appears in Material Requests list
- [ ] Start a chat conversation — real-time messages work
- [ ] Open Channels — can view and post in a discussion
- [ ] Notification bell updates in real time
- [ ] Admin can create a new user in User Management

---

## 14. Troubleshooting & Common Errors

### 14.1 Backend Errors

---

**Error:** `ECONNREFUSED` or `connect ECONNREFUSED 127.0.0.1:5432`

```
Error: connect ECONNREFUSED 127.0.0.1:5432
```

**Cause:** PostgreSQL is not running.

**Fix:**

```bash
# Windows — start PostgreSQL service
net start postgresql-x64-16   # Adjust version number as needed

# macOS
brew services start postgresql@16

# Linux (systemd)
sudo systemctl start postgresql
```

---

**Error:** `password authentication failed for user "postgres"`

**Cause:** The `DB_PASSWORD` in `.env` does not match your PostgreSQL superuser password.

**Fix:** Update `backend/.env`:

```env
DB_PASSWORD=your_actual_postgres_password
```

---

**Error:** `database "DekaDB" does not exist`

**Cause:** The database was not created before loading the SQL file.

**Fix:**

```bash
psql -U postgres -c "CREATE DATABASE \"DekaDB\";"
psql -U postgres -d DekaDB -f DekaDB.sql
psql -U postgres -d DekaDB -f backend/migrations.sql
```

---

**Error:** `JsonWebTokenError: invalid signature` or `jwt malformed`

**Cause:** `JWT_SECRET` in `.env` is empty, missing, or was changed after users logged in.

**Fix:** Set a proper secret in `backend/.env` and have all users log out and log back in.

---

**Error:** `SyntaxError: Cannot use import statement in a module` or ES Module errors

**Cause:** Node.js version is too old (below v14.16).

**Fix:** Upgrade to Node.js v18 or higher.

---

**Error:** `listen EADDRINUSE: address already in use :::4000`

**Cause:** Another process is already using port 4000.

**Fix:**

```bash
# Find the process using port 4000
# Windows
netstat -ano | findstr :4000
taskkill /PID <pid> /F

# macOS / Linux
lsof -ti:4000 | xargs kill -9
```

Or change the port in `backend/.env`:

```env
PORT=4001
```

And update `system/.env` accordingly:

```env
VITE_API_URL=http://localhost:4001/api
```

---

**Error:** `CORS error` in browser console when the frontend calls the backend

**Cause:** `FRONTEND_URL` in `backend/.env` does not match the frontend's actual origin.

**Fix:**

```env
FRONTEND_URL=http://localhost:5173
```

Ensure there is no trailing slash.

---

### 14.2 Database Errors

---

**Error:** `relation "app_users" does not exist` (or any other table)

**Cause:** `DekaDB.sql` was not loaded, or it was loaded into a different database.

**Fix:**

```bash
psql -U postgres -d DekaDB -f DekaDB.sql
psql -U postgres -d DekaDB -f backend/migrations.sql
```

---

**Error:** `column "branch_id" of relation "disbursements" does not exist`

**Cause:** Migrations were not applied after loading the base schema.

**Fix:** Run the migrations file:

```bash
psql -U postgres -d DekaDB -f backend/migrations.sql
```

---

**Error:** `duplicate key value violates unique constraint` when loading seed data

**Cause:** You are loading `DekaDB.sql` into a database that already has data.

**Fix:** Drop and recreate the database:

```bash
psql -U postgres -c "DROP DATABASE \"DekaDB\";"
psql -U postgres -c "CREATE DATABASE \"DekaDB\";"
psql -U postgres -d DekaDB -f DekaDB.sql
psql -U postgres -d DekaDB -f backend/migrations.sql
```

---

**Error:** `psql: command not found`

**Cause:** PostgreSQL's `bin` directory is not in your system `PATH`.

**Fix (Windows):**

1. Open **System Properties → Environment Variables**
2. Under **System Variables**, find `Path` and click **Edit**
3. Add the path: `C:\Program Files\PostgreSQL\<version>\bin`
4. Open a new terminal and retry

---

### 14.3 Frontend Errors

---

**Error:** `Failed to fetch` or network errors in the browser console

**Cause:** The backend is not running, or `VITE_API_URL` in `system/.env` is incorrect.

**Fix:**

1. Confirm the backend is running: `http://localhost:4000/api/health`
2. Check `system/.env`: `VITE_API_URL=http://localhost:4000/api`
3. Restart the Vite dev server after changing `.env`: `npm run dev`

---

**Error:** Blank page with `Module not found` or `Cannot resolve module` in the Vite output

**Cause:** Dependencies were not installed.

**Fix:**

```bash
cd system
npm install
```

---

**Error:** Login succeeds but redirect does not work (stays on `/login`)

**Cause:** The browser's `localStorage` may have stale or corrupted data.

**Fix:**

1. Open browser DevTools → Application → Local Storage
2. Clear all entries under `http://localhost:5173`
3. Reload and try logging in again

---

**Error:** Charts on the Dashboard do not render or show empty state

**Cause:** The backend has no data yet, or the date range has no records.

**Fix:** This is expected on a fresh installation. Create some sample records (transactions, orders, shipments) to populate the charts.

---

**Error:** Real-time chat or notifications do not work (Socket.IO not connecting)

**Cause:** The browser is blocking the WebSocket connection, or the backend Socket.IO server is not running.

**Fix:**

1. Check browser console for `WebSocket connection failed` errors
2. Ensure the backend is running on port 4000
3. Ensure no firewall or proxy is blocking WebSocket connections
4. Verify `VITE_API_URL` does not have a trailing slash that breaks the Socket.IO path

---

### 14.4 Account & Login Errors

---

**Error:** Login fails with `Account is locked`

**Cause:** 5 consecutive failed login attempts triggered the 15-minute lockout.

**Fix:** Wait 15 minutes, then try again. Or ask an admin to reset the password (which also clears the lockout counter).

---

**Error:** Login fails with `Account is deactivated`

**Cause:** An administrator has deactivated the account.

**Fix:** Contact your system administrator to reactivate the account.

---

**Error:** Login fails immediately with correct credentials

**Cause:** The JWT_SECRET may have changed, or the account may not exist in the current database.

**Fix:**
1. Confirm the database has the user: `SELECT email FROM app_users WHERE email = 'youremail@example.com';`
2. Confirm `backend/.env` has a valid, non-empty `JWT_SECRET`
3. Try resetting the password through the admin interface

---

## 15. Development Workflow Notes

### Running in Watch Mode

All three services support hot-reloading in development:

- **Backend:** `nodemon` watches for file changes and restarts automatically
- **System Frontend:** Vite HMR (Hot Module Replacement) updates the browser without a full reload
- **Website:** Same as above

### Building for Production

```bash
# Backend — no build step required; deploy server.js directly
# System Frontend
cd system && npm run build   # Outputs to system/dist/

# Website
cd website && npm run build  # Outputs to website/dist/
```

The `dist/` folders can be served with any static web server (nginx, Apache, Caddy, etc.) or deployed to a hosting platform.

### Running Linting

```bash
cd system && npm run lint
```

### Port Summary

| Service | Port | Command |
|---|---|---|
| Backend API + Socket.IO | 4000 | `cd backend && npm run dev` |
| Employee System (Vite) | 5173 | `cd system && npm run dev` |
| Public Website (Vite) | 3000 | `cd website && npm run dev` |
| PostgreSQL | 5432 | (started as a system service) |

### Useful psql Commands

```sql
-- List all databases
\l

-- Connect to a database
\c DekaDB

-- List all tables
\dt

-- Describe a table's columns
\d app_users

-- Exit psql
\q
```

### Resetting the Database (Full Wipe)

To completely reset the database to a clean state:

```bash
psql -U postgres -c "DROP DATABASE IF EXISTS \"DekaDB\";"
psql -U postgres -c "CREATE DATABASE \"DekaDB\";"
psql -U postgres -d DekaDB -f DekaDB.sql
psql -U postgres -d DekaDB -f backend/migrations.sql
```

---

*End of Local Installation Guide*
