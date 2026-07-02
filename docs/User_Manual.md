# Deka Sales Website System V4
## User Manual

**Version:** 4.0  
**Date:** May 2026  
**Prepared for:** Internal Operations Staff, Accounting, and Administration

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Accessing the System](#2-accessing-the-system)
3. [Login & Authentication](#3-login--authentication)
4. [Dashboard Overview](#4-dashboard-overview)
5. [Role-Based Navigation Guide](#5-role-based-navigation-guide)
   - 5.1 [Admin Role](#51-admin-role)
   - 5.2 [Accounting Role](#52-accounting-role)
   - 5.3 [Staff / Employee Role](#53-staff--employee-role)
6. [Module Walkthroughs](#6-module-walkthroughs)
   - 6.1 [Material Requests](#61-material-requests)
   - 6.2 [Logistics — Incoming](#62-logistics--incoming)
   - 6.3 [Logistics — Outgoing](#63-logistics--outgoing)
   - 6.4 [Disbursement Fund](#64-disbursement-fund)
   - 6.5 [Accounting & Transactions](#65-accounting--transactions)
   - 6.6 [Billing & Invoices](#66-billing--invoices)
   - 6.7 [Warehouse Stock Management](#67-warehouse-stock-management)
   - 6.8 [Project Management](#68-project-management)
   - 6.9 [Channels & Discussions](#69-channels--discussions)
   - 6.10 [Chat (Direct Messages)](#610-chat-direct-messages)
   - 6.11 [Notifications](#611-notifications)
   - 6.12 [Audit History](#612-audit-history)
7. [Admin Tools](#7-admin-tools)
   - 7.1 [User Management](#71-user-management)
   - 7.2 [Approval Workflows](#72-approval-workflows)
   - 7.3 [Incoming Request Queue](#73-incoming-request-queue)
   - 7.4 [Admin Dashboard](#74-admin-dashboard)
8. [Profile & Account Settings](#8-profile--account-settings)
9. [Branch Selector](#9-branch-selector)
10. [Status Reference](#10-status-reference)
11. [Frequently Asked Questions](#11-frequently-asked-questions)

---

## 1. System Overview

The **Deka Sales Website System V4** is an internal business operations platform designed to manage logistics, accounting, inventory, and communications across multiple branches. It consists of two web applications:

| Application | URL | Purpose |
|---|---|---|
| **Employee System** | `http://localhost:5173` | Internal portal for staff, accounting, and admins |
| **Public Website** | `http://localhost:3000` | Company website for customers and visitors |

This manual covers the **Employee System** exclusively.

### Core Capabilities

- **Logistics tracking** — monitor incoming orders/deliveries and outgoing shipments
- **Material requests** — submit and track stock or fund requests with an approval workflow
- **Accounting** — manage transactions, invoices, and disbursements
- **Warehouse management** — track stock levels across branches with automatic status alerts
- **Project management** — create and monitor deployment projects with employee assignments
- **Communication** — branch channels, discussion threads, and direct messaging
- **Audit trail** — complete immutable log of all system actions

---

## 2. Accessing the System

Open a modern web browser (Chrome, Firefox, or Edge recommended) and navigate to:

```
http://localhost:5173
```

You will be redirected to the **Login** page automatically if you are not authenticated.

> **Note:** The system is optimized for desktop use with a minimum screen width of 1024px.

---

## 3. Login & Authentication

### Logging In

1. Navigate to `http://localhost:5173/login`
2. Enter your **Email Address** and **Password**
3. Click **Login**

On successful login:
- **Admin users** are redirected to `/admin/users` (User Management)
- **Accounting users** are redirected to `/` (Dashboard)
- **Staff users** are redirected to `/` (Dashboard)

### Account Security

| Policy | Detail |
|---|---|
| **Session duration** | 8 hours — you will be logged out automatically after 8 hours of inactivity or token expiry |
| **Failed login lockout** | After **5 consecutive failed login attempts**, your account is locked for **15 minutes** |
| **Account deactivation** | If your account is deactivated, contact your administrator |

### Logging Out

Click the **Logout** button in the sidebar or navigation menu. Your session will be cleared from the browser immediately.

### Forgot Password / Locked Out

Contact your system administrator to:
- Reset your password
- Unlock your account (after the 15-minute lockout window passes, you may try again automatically)

---

## 4. Dashboard Overview

The Dashboard (`/`) is the default landing page for all authenticated users. It provides a real-time summary of your branch's operational status.

### Dashboard Components

| Component | Description |
|---|---|
| **Module Cards** | Quick-count tiles for Transactions, Incoming, Outgoing, Material Requests, Disbursements, and Invoices |
| **Revenue vs Expense Chart** | Visual comparison of income against expenses; configurable time range |
| **Logistics Volume Chart** | Volume trend for incoming and outgoing logistics activity |
| **Recent Activities** | Live feed of the latest actions in your branch |
| **Pending Items** | Counters for items requiring your attention (e.g., edit requests awaiting approval) |

### Chart Time Ranges

Click the time range selector on any chart to switch between:

| Option | Description |
|---|---|
| `1D` | Today |
| `1W` | Last 7 days |
| `1M` | Last 30 days (default) |
| `3M` | Last 3 months |
| `6M` | Last 6 months |
| `1Y` | Last 12 months |

> **Branch note:** Staff users see only their assigned branch's data. Admin and Accounting users see all-branch data by default.

---

## 5. Role-Based Navigation Guide

The system enforces three distinct roles. Pages and actions available to each role are listed below.

### 5.1 Admin Role

The Admin role has full access to all system features.

#### Navigation Menu — Admin

| Section | Menu Item | Path | Description |
|---|---|---|---|
| **Main** | Dashboard | `/` | Operational overview |
| **Main** | Admin Dashboard | `/admin/dashboard` | System-wide admin metrics |
| **Operations** | Material Requests | `/material-request` | View and manage material requests |
| **Operations** | Disbursement Fund | `/disbursement` | View and manage disbursements |
| **Logistics** | Incoming | `/logistics/incoming` | Monitor orders and deliveries |
| **Logistics** | Outgoing | `/logistics/outgoing` | Monitor and manage shipments |
| **Finance** | Accounting | `/accounting` | Transactions (income & expense) |
| **Finance** | Billing | `/billing` | Invoices and payments |
| **Finance** | All History | `/all-history` | Complete audit trail |
| **Admin** | User Management | `/admin/users` | Create/edit/deactivate users |
| **Admin** | Approvals | `/admin/approvals` | Review edit requests from staff |
| **Admin** | Incoming Requests | `/admin/incoming-requests` | Review staff submissions |
| **Admin** | Warehouse | `/admin/warehouse` | Manage warehouse stock |
| **Admin** | Projects | `/admin/projects` | Create and manage projects |
| **Collaboration** | Channels | `/channels` | Branch discussions and threads |
| **Account** | Profile | `/profile` | View profile, change password |

#### Admin Exclusive Capabilities

- Create, edit, deactivate, and reset user passwords
- Approve or reject staff edit requests
- Approve or reject incoming request submissions
- Create, update, delete, and transfer warehouse stock
- Create, edit, and delete projects
- View all branches' data without branch filtering

---

### 5.2 Accounting Role

Accounting has full financial visibility and approval authority, but cannot manage users or stock.

#### Navigation Menu — Accounting

| Section | Menu Item | Path | Description |
|---|---|---|---|
| **Main** | Dashboard | `/` | Operational overview |
| **Operations** | Material Requests | `/material-request` | View material requests |
| **Operations** | Disbursement Fund | `/disbursement` | View and manage disbursements |
| **Logistics** | Incoming | `/logistics/incoming` | Monitor orders and deliveries |
| **Logistics** | Outgoing | `/logistics/outgoing` | Monitor shipments |
| **Finance** | Accounting | `/accounting` | Transactions (income & expense) |
| **Finance** | Billing | `/billing` | Invoices and payments |
| **Finance** | All History | `/all-history` | Complete audit trail |
| **Admin** | Approvals | `/admin/approvals` | Review edit requests |
| **Admin** | Incoming Requests | `/admin/incoming-requests` | Review staff submissions |
| **Collaboration** | Channels | `/channels` | Branch discussions |
| **Account** | Profile | `/profile` | View profile, change password |

#### Accounting Exclusive Capabilities

- Create and manage transactions and invoices
- View all-branch financial data (no branch restriction)
- Approve or reject edit requests and incoming submissions

---

### 5.3 Staff / Employee Role

Staff have branch-scoped access to operational modules. All submissions go through an approval workflow.

#### Navigation Menu — Staff

| Section | Menu Item | Path | Description |
|---|---|---|---|
| **Main** | Dashboard | `/` | Branch-scoped operational overview |
| **Operations** | Material Requests | `/material-request` | Create and track material requests |
| **Operations** | Disbursement Fund | `/disbursement` | Create and track disbursements |
| **Logistics** | Incoming | `/logistics/incoming` | View branch incoming orders/deliveries |
| **Logistics** | Outgoing | `/logistics/outgoing` | Create and track outgoing shipments |
| **Projects** | Project Overview | `/project-overview` | View assigned projects |
| **Collaboration** | Channels | `/channels` | Branch discussions and threads |
| **Account** | Profile | `/profile` | View profile, change password |

#### Staff Limitations

- All data is filtered to the staff member's assigned branch(es)
- Material requests and disbursements must be submitted as **incoming requests** for admin review before they become active records
- Edits to existing submissions must be requested through the **Edit Request** workflow
- Cannot approve, reject, or access admin pages
- Cannot view financial records (Accounting, Billing, All History)

---

## 6. Module Walkthroughs

### 6.1 Material Requests

**Path:** `/material-request`  
**Access:** All roles

Material requests are used to request stock replenishment, fund allocation, or stock transfers between branches.

#### Creating a Material Request (Staff)

1. Navigate to **Material Requests** from the sidebar
2. Click **New Request**
3. Fill in the required fields:

| Field | Description |
|---|---|
| **Reference No.** | Unique reference identifier |
| **Description** | What is being requested and why |
| **Quantity** | Number of units requested |
| **Unit Price** | Price per unit |
| **Estimated Cost** | Total estimated cost (auto-calculated or manual) |
| **Request Type** | `Regular` (standard request) or `Transfer` (between branches) |
| **Payment Mode** | How payment will be made |
| **Payment Details** | Additional payment information |

4. For **Transfer** requests, select the **Source Branch** and **Destination Branch**
5. Accept the **Terms & Conditions**
6. Click **Submit** — the request is queued as an **Incoming Request** for admin review

#### Request Statuses

| Status | Meaning |
|---|---|
| `Pending` | Submitted, awaiting admin review |
| `Approved` | Admin approved; record is now active |
| `In Progress` | Being fulfilled |
| `Completed` | Fulfilled and closed |
| `Rejected` | Declined by admin (with optional reason) |

#### Requesting an Edit (Staff)

If you need to modify a submitted request:

1. Open the request record
2. Click the **Request Edit** button
3. Make your changes in the **Edit Request Modal**
4. Submit — an admin must approve the change before it takes effect

#### Approving/Rejecting Requests (Admin/Accounting)

Navigate to `/admin/incoming-requests`. See [Section 7.3](#73-incoming-request-queue) for the full workflow.

---

### 6.2 Logistics — Incoming

**Path:** `/logistics/incoming`  
**Access:** All roles

This module tracks **vendor orders** and **supplier deliveries** entering the branch.

#### Viewing Records

- The page shows two tabs: **Orders** and **Deliveries**
- Each record displays: reference number, description, quantity, status, supplier, branch, and timestamps

#### Creating an Order or Delivery (Staff)

1. Click **New Order** or **New Delivery**
2. Complete the form with item details, supplier information, and expected date
3. Submit — the record is created immediately (no approval required for logistics entries)

#### Updating Status

1. Open a record
2. Click the **Update Status** button
3. Select the new status (e.g., `Received`, `Cancelled`)
4. A status log entry is automatically recorded with your user ID and timestamp

#### Status Values

| Status | Meaning |
|---|---|
| `Pending` | Awaiting arrival |
| `Received` | Item has arrived at branch |
| `Cancelled` | Order or delivery cancelled |

---

### 6.3 Logistics — Outgoing

**Path:** `/logistics/outgoing`  
**Access:** All roles

This module tracks **outgoing shipments** sent from the branch.

#### Creating a Shipment

1. Click **New Shipment**
2. Fill in shipment details:

| Field | Description |
|---|---|
| **Reference No.** | Unique shipment reference |
| **Description** | Contents or purpose |
| **Quantity** | Number of units shipped |
| **Destination** | Where the shipment is going |
| **Shipping Method** | `Lalamove` or `Bus` |

3. For **Lalamove** shipments: enter the tracking link
4. For **Bus** shipments: enter bus company name, bus number, shipping number, and conductor's phone number
5. Submit

#### Confirming Receipt

When a shipment has been received at the destination:

1. Open the shipment record
2. Click **Mark as Received**
3. The system records your user ID and the timestamp as the receiver

#### Shipment Statuses

| Status | Meaning |
|---|---|
| `Pending` | Prepared, not yet shipped |
| `Shipped` | In transit |
| `Received` | Confirmed received at destination |
| `Cancelled` | Shipment cancelled |

---

### 6.4 Disbursement Fund

**Path:** `/disbursement`  
**Access:** All roles

Disbursements manage the transfer of funds between accounts or for specific operational purposes.

#### Creating a Disbursement (Staff)

1. Click **New Disbursement**
2. Enter: amount, purpose, recipient details, and payment mode
3. Submit — queued as an incoming request for admin approval

#### Disbursement Statuses

| Status | Meaning |
|---|---|
| `Pending` | Awaiting approval or processing |
| `Disbursed` | Funds have been transferred |

#### Requesting an Edit

Use the **Request Edit** button on an existing disbursement record to submit a change request for admin approval.

---

### 6.5 Accounting & Transactions

**Path:** `/accounting`  
**Access:** Admin, Accounting

This module manages all financial transactions categorized as income or expense.

#### Viewing Transactions

- Filter by **Type** (Income / Expense), **Category**, or **Date Range**
- The page header shows total income and total expense for the filtered period

#### Creating a Transaction

1. Click **New Transaction**
2. Fill in:

| Field | Description |
|---|---|
| **Type** | `Income` or `Expense` |
| **Category** | Select from predefined expense/income categories |
| **Amount** | Transaction amount |
| **Description** | Details of the transaction |
| **Date** | Transaction date |

3. Submit

#### Updating a Transaction

Open any transaction record and click **Edit** to update its details or status.

---

### 6.6 Billing & Invoices

**Path:** `/billing`  
**Access:** Admin, Accounting

This module manages client invoices.

#### Viewing Invoices

The page shows all invoices with totals for **Paid** and **Unpaid** amounts.

#### Creating an Invoice

1. Click **New Invoice**
2. Enter: client name, invoice reference, amount, due date, and description
3. Submit

#### Marking an Invoice as Paid

1. Open the invoice record
2. Click **Mark as Paid**
3. Confirm — the invoice status updates to `Paid` and the payment timestamp is recorded

#### Invoice Statuses

| Status | Meaning |
|---|---|
| `Unpaid` | Invoice issued, payment not yet received |
| `Paid` | Payment received and confirmed |

---

### 6.7 Warehouse Stock Management

**Path:** `/admin/warehouse`  
**Access:** Admin only

This module manages physical inventory levels across all branches.

#### Viewing Stock

- Stock items display: SKU, name, quantity, minimum quantity, unit price, status, and last modified timestamp

#### Stock Status Indicators

| Status | Condition | Indicator Color |
|---|---|---|
| `OK` | `qty > min_qty` | Green |
| `Low` | `qty <= min_qty` (but > 0) | Yellow/Orange |
| `Out of Stock` | `qty <= 0` | Red |

> Status updates automatically when quantities are changed.

#### Creating a Stock Item

1. Click **Add Item**
2. Enter: SKU, name, initial quantity, minimum quantity threshold, and unit price
3. Submit

#### Updating Stock

1. Open a stock item
2. Click **Edit**
3. Adjust quantity or minimum quantity threshold
4. Submit — your user ID and edit timestamp are recorded

#### Transferring Stock Between Branches

1. Click **Transfer Stock**
2. Select source branch and destination branch
3. Select the stock item and specify quantity
4. Submit — both branches' quantities update atomically

#### Deleting a Stock Item

1. Open the item
2. Click **Delete**
3. Confirm deletion — this action is permanent

---

### 6.8 Project Management

**Path (Admin):** `/admin/projects`  
**Path (Staff):** `/project-overview`  
**Access:** Admin (full CRUD), All roles (read-only)

Projects track deployment or operational projects that may involve multiple employees and shipments.

#### Creating a Project (Admin)

1. Navigate to `/admin/projects`
2. Click **New Project**
3. Enter project name, description, and assign employees
4. Submit

#### Linking Shipments to a Project

When creating or editing a shipment in Logistics — Outgoing, you may assign it to a project using the **Project** dropdown field.

#### Viewing Projects (Staff)

Navigate to **Project Overview** in the sidebar to view projects you are assigned to (read-only).

---

### 6.9 Channels & Discussions

**Path:** `/channels`  
**Access:** All roles

Channels are persistent group communication spaces organized by branch and an all-company channel.

#### Channel Types

| Type | Access | Discussion Approval |
|---|---|---|
| **Branch Channel** | Members of that branch only | Auto-approved |
| **All-Chat** | All system users | Requires admin approval |

#### Browsing Channels

1. Navigate to **Channels** in the sidebar
2. Select a channel from the list on the left
3. Browse existing discussion threads on the right

#### Starting a Discussion

1. Open a channel
2. Click **New Discussion**
3. Enter a title for the discussion thread
4. Submit — branch discussions are immediately visible; all-chat submissions are pending until an admin approves

#### Participating in a Discussion

1. Open a discussion thread
2. Type your message in the input field at the bottom
3. Press **Enter** or click **Send**
4. Messages are delivered in real time to all participants viewing the thread

#### Read Receipts

Each discussion shows a **"Seen by X / Y"** indicator, showing how many participants have read up to the latest message. Click the indicator to see who has read the thread.

---

### 6.10 Chat (Direct Messages)

**Access:** All roles  
**Trigger:** Click the **Chat** icon (floating button or sidebar)

The chat widget enables real-time 1-to-1 messaging between any two system users.

#### Starting a Conversation

1. Open the **Chat Widget** (floating button in the bottom-right corner)
2. Click **New Conversation**
3. Search for and select a user
4. Type your message and press **Enter** or **Send**

#### Features

- Unread message badge on the chat icon
- Last message preview in the conversation list
- Typing indicator (appears when the other party is typing)
- Message history with cursor-based pagination (scroll up to load older messages)

---

### 6.11 Notifications

**Access:** All roles  
**Location:** Bell icon in the top navigation bar

Notifications alert you to events that require attention or are relevant to your work.

#### Notification Categories

| Category | Trigger |
|---|---|
| **Approval** | An edit request or incoming request was approved or rejected |
| **Shipment** | A shipment linked to your branch was received |
| **Disbursement** | A disbursement's status changed |
| **Request** | A new incoming request requires admin review |

#### Managing Notifications

- Click the **bell icon** to open the notification dropdown
- Click a notification to navigate to the related record
- Click **Mark All as Read** to clear the unread badge
- Individual notifications can be dismissed by clicking the read button on each item

---

### 6.12 Audit History

**Path:** `/all-history`  
**Access:** Admin, Accounting

The audit trail is an immutable record of every significant action taken in the system.

#### Viewing the Audit Log

- Filter by **Date Range**, **Action Type**, **User**, or **Branch**
- Each entry shows: timestamp, action, entity affected, who performed it, and metadata

#### Common Audit Events

| Action | Description |
|---|---|
| `CREATE` | A new record was created |
| `UPDATE` | An existing record was modified |
| `DELETE` | A record was removed |
| `APPROVE` | An incoming or edit request was approved |
| `REJECT` | A request was declined |
| `LOGIN` | A user logged in |
| `PASSWORD_RESET` | A password was reset by an admin |

---

## 7. Admin Tools

### 7.1 User Management

**Path:** `/admin/users`  
**Access:** Admin only

#### Creating a New User

1. Click **Add User**
2. Fill in:

| Field | Description |
|---|---|
| **Username** | Display name for the user |
| **Email** | Login email address (must be unique) |
| **Password** | Initial password (minimum 8 characters) |
| **Role** | `Admin`, `Accounting`, or `Staff` |
| **Branches** | One or more branches the user is assigned to |

3. Click **Create** — the user can immediately log in with the provided credentials

#### Editing a User

1. Locate the user in the table
2. Click **Edit**
3. Modify email, username, role, or branch assignments
4. Save changes

#### Resetting a User's Password

1. Locate the user
2. Click **Reset Password**
3. Enter and confirm the new password
4. Save — the user's failed login counter is also cleared

#### Deactivating a User

1. Locate the user
2. Click **Deactivate**
3. Confirm — the user's account is soft-deleted (`is_active = false`); they cannot log in but their records are preserved

---

### 7.2 Approval Workflows

**Path:** `/admin/approvals`  
**Access:** Admin, Accounting

This page manages **Edit Requests** — changes that staff members have requested on their own existing records.

#### Reviewing an Edit Request

1. Open `/admin/approvals`
2. Select a pending request from the list
3. Review the **before/after comparison** showing the proposed changes
4. Click **Approve** to apply the change, or **Reject** to decline it
5. Optionally add a **review note** explaining your decision
6. The requester receives a notification of the outcome

---

### 7.3 Incoming Request Queue

**Path:** `/admin/incoming-requests`  
**Access:** Admin, Accounting

This page manages new submissions from staff before they become active records in the system.

#### How It Works

When a staff member creates a material request or disbursement, it enters the **Incoming Request Queue** with a `Pending` status. It does **not** appear in the active records until an admin approves it.

#### Reviewing an Incoming Request

1. Open `/admin/incoming-requests`
2. Select a pending submission
3. Review all submitted details (reference, description, amount, payment mode, etc.)
4. Choose:
   - **Approve** — the actual record is created and the requester is notified
   - **Reject** — the submission is declined; add an optional reason/note for the requester

---

### 7.4 Admin Dashboard

**Path:** `/admin/dashboard`  
**Access:** Admin, Accounting

The Admin Dashboard provides a system-wide operational view without branch filtering.

#### Dashboard Panels

| Panel | Description |
|---|---|
| **All Transactions** | Total income and expense across all branches |
| **All Shipments** | Outgoing shipment status across all branches |
| **All Disbursements** | Fund transfers across all branches |
| **Approval Counters** | Number of pending edit requests and incoming requests |
| **Activity Timeline** | Recent user actions system-wide |

---

## 8. Profile & Account Settings

**Path:** `/profile`  
**Access:** All roles

#### Viewing Your Profile

The profile page displays:
- Your username and email address
- Your assigned role
- Your assigned branch(es)
- Your last login timestamp

#### Changing Your Password

1. Navigate to `/profile`
2. Click **Change Password**
3. Enter your **current password**
4. Enter and confirm your **new password** (minimum 8 characters)
5. Click **Save** — your password is updated immediately

> If you have forgotten your current password, contact an administrator to perform a password reset on your behalf.

---

## 9. Branch Selector

If you are assigned to **multiple branches**, a **Branch Selector** dropdown appears in the navigation bar.

- Select a branch to filter all module data to that branch
- Your selected branch is remembered during your session
- Admin and Accounting users see all-branch data by default regardless of the selector

---

## 10. Status Reference

### Universal Statuses

| Status | Meaning |
|---|---|
| `Pending` | Awaiting action or approval |
| `Approved` | Accepted and active |
| `Rejected` | Declined |
| `In Progress` | Being worked on |
| `Completed` | Finished and closed |
| `Cancelled` | Terminated before completion |

### Logistics Statuses

| Status | Module | Meaning |
|---|---|---|
| `Pending` | Orders / Deliveries / Shipments | Not yet processed |
| `Received` | Orders / Deliveries | Arrived and confirmed |
| `Shipped` | Shipments | Dispatched, in transit |
| `Received` | Shipments | Confirmed received at destination |
| `Cancelled` | All Logistics | Terminated |

### Financial Statuses

| Status | Module | Meaning |
|---|---|---|
| `Pending` | Disbursements | Awaiting disbursement |
| `Disbursed` | Disbursements | Funds transferred |
| `Unpaid` | Invoices | Payment not yet received |
| `Paid` | Invoices | Payment confirmed |

### Stock Statuses

| Status | Condition |
|---|---|
| `OK` | Quantity is above minimum threshold |
| `Low` | Quantity is at or below minimum threshold |
| `Out of Stock` | Quantity is zero or negative |

---

## 11. Frequently Asked Questions

**Q: Why can't I see data from other branches?**  
A: Staff accounts are scoped to their assigned branch(es) only. If you need access to another branch, ask your administrator to update your branch assignments.

**Q: I submitted a material request but it doesn't appear in the main list. Where is it?**  
A: Staff submissions go to the **Incoming Request Queue** first. After admin approval, the record appears in the main Material Requests list and you will receive a notification.

**Q: I made a mistake in my submission. How do I fix it?**  
A: Open the record and click **Request Edit**. Fill in the corrected information in the Edit Request Modal and submit. An admin must approve the change before it takes effect.

**Q: I was locked out after too many failed login attempts. What do I do?**  
A: Wait **15 minutes** — the lockout clears automatically. If the wait is not acceptable, ask an administrator to reset your password (which also clears the lockout counter).

**Q: My session expired. What should I do?**  
A: Sessions last 8 hours. Simply log in again at `/login`. Your data is preserved.

**Q: I can see the Channels page but my discussion wasn't approved. Who should I contact?**  
A: Discussions in the **All-Chat** channel require admin approval before they are visible. Contact your system administrator to review the pending thread.

**Q: How do I know if my notification has been addressed?**  
A: Open the notification, click through to the related record, and check its current status. Approved/rejected items have their status updated on the record directly.

**Q: A shipment shows "Shipped" but we already received it. What do I do?**  
A: Navigate to **Logistics → Outgoing**, open the shipment record, and click **Mark as Received**. This records your user ID and timestamp as the confirmed receiver.

---

*End of User Manual*
