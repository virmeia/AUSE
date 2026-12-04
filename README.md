# AUSE — Appliance Utility Service & Engagement

A full-stack home-appliance repair management, dispatching, quotation, and billing platform built with **React (Vite + Tailwind CSS v4)**, **Node.js (Express 5)**, and **MySQL / TiDB**.

AUSE connects homeowners, field technicians, and service administrators in a single role-based workflow—from online repair booking and itemized quotation approval to technician dispatch, on-site completion sign-off, missed-visit recovery, billing, PDF Official Receipts, and 30-day warranty tracking.

---

## Table of Contents

- [System Overview](#system-overview)
- [User Roles & Portals](#user-roles--portals)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Core Lifecycle Workflow](#core-lifecycle-workflow)
- [API Endpoints](#api-endpoints)
- [Database Schema Overview](#database-schema-overview)
- [Local Setup & Installation](#local-setup--installation)

---

## System Overview

AUSE streamlines end-to-end home-appliance repair operations:

1. **Public Portal & Lead Capture**: Landing page with supported services, 3-step repair workflow, live verified customer reviews & published feedback marquee, Terms & Conditions (`/legal`), Data Privacy Notice (`/privacy` — aligned with RA 10173), and an Inquiry/Feedback contact form.
2. **Customer Verification & Onboarding**: Email 6-digit OTP verification (with 60s cooldown and rate-limited attempts), Philippine mobile number normalization (`+639XXXXXXXXX`), and strong password enforcement.
3. **Repair Ticketing & Itemized Quotations**: Customers submit appliance requests with photos and preferred arrival windows. Admins (and technicians on-site) issue itemized Labor, Part, and Diagnostic Fee quotations.
4. **Technician Dispatch, Missed-Visit Recovery & Field Execution**: Admins assign active technicians with date/arrival-window conflict detection, track workload readiness, and reschedule missed visits. Technicians toggle On-Duty/Off-Duty status, start visits, flag missed visits with reasons, submit on-site re-quotes with proof photos, collect on-site payment, upload after-repair photos, and capture customer e-signatures.
5. **Billing, Receipts & Warranty**: Supports `Cash`, `GCash`, `Maya`, and `Bank Transfer` with Partial/Paid tracking, downloadable PDF Official Receipts (`pdfkit`), automated HTML receipt emails (`nodemailer`), and a 30-day post-repair workmanship warranty with warranty claim ticket creation.
6. **Analytics, Reporting & Audit Trail**: Admin operations dashboard with revenue charts, appliance demand breakdown, yearly ticket volume wave chart, filterable CSV & landscape PDF reports, and chronological system activity logs.

---

## User Roles & Portals

### 1. Public & Authentication (`/`, `/login`, `/register`, `/legal`, `/privacy`)
- Service showcase, 3-step process overview, and verified customer testimonials
- General Inquiry & Star-Rated Feedback submission form
- Customer registration with 6-digit email OTP verification
- JWT-authenticated login with automatic role-based redirection and inactive-account protection

### 2. Customer Portal (`/customer/*`)
- **My Repairs (`/customer/dashboard`)**: Track active repairs via a 4-step progress bar, review pending quotes, cancel eligible requests with a reason, download PDF receipts, rebook past units, or save units to My Appliances.
- **Book a Repair (`/customer/new-request`)**: Quick-fill from saved appliances, dynamic appliance categories from `/api/services`, custom appliance input, preferred date & arrival window (with past-slot locking), and photo upload (up to 5 MB).
- **Request Details (`/customer/requests/:id`)**: Full diagnosis & itemized quote breakdown, Approve/Decline quotation modal (with diagnostic fee awareness), self-reschedule requests (enforcing a 12-hour cutoff), payment summary, PDF receipt download, 30-day warranty status & claim submission, after-repair photo & customer sign-off preview, and 1–5 star verified review submission.
- **My Appliances (`/customer/appliances`)**: Manage household appliance garage for 1-click booking.
- **Profile (`/customer/profile`)**: Update contact details and default home-service address (plus password change in the top bar menu).

### 3. Technician Portal (`/technician/*`)
*(Shares the unified customer-facing top navbar + mobile bottom bar UI/UX.)*
- **Field Dispatch (`/technician/dashboard`)**: Toggle `On Duty` / `Off Duty`, view Today/In-Progress/To-Collect KPIs, inspect reported issues, call customers, open Google Maps navigation, mark unfulfilled visits as `Missed` with preset or custom reasons, start visits (`Scheduled` → `In Progress`), submit revised on-site quotes with diagnostic proof photos, and complete repairs with on-site payment collection, after-repair photos, and HTML5 canvas customer e-signature.
- **Schedule & Route (`/technician/schedule`)**: Chronological visit timeline grouped by date with a persistent daily parts loadout checklist (`localStorage`).
- **Remittance & History (`/technician/history`)**: Completed jobs, active warranty badges, customer ratings/reviews, and Cash vs. GCash/Digital remittance breakdown.

### 4. Admin Workspace (`/admin/*`)
*(Dedicated collapsible sidebar workspace for back-office operations.)*
- **Dashboard (`/admin/dashboard`)**: Real-time KPIs (Revenue, Total Requests, Active Queue, Completed), Monthly Revenue bar chart, Appliance Demand breakdown, Yearly Service Volume SVG wave chart, Recent Requests, and Technician Dispatch Readiness ranking.
- **Repair Requests (`/admin/requests`)**: Active Queue vs. History tabs, status filters (including `Missed`), ticket inspection modal, itemized quote builder (`₱350` inspection preset included), technician dispatch/reschedule modal with overlap checks and custom reschedule reasons, payment settlement with workflow guards, and dynamic Supported Appliance Types manager (add, hide/show, reorder, delete).
- **Payments & Billing (`/admin/payments`)**: Transaction ledger with status filters, balance settlement, PDF Official Receipt downloads, and Billing & Settlement channel/OR preferences.
- **Inquiries, Feedback & Reviews (`/admin/inquiries`)**: Triage public inquiries, publish/unpublish customer feedback to the landing page, and monitor verified post-repair reviews.
- **Technicians (`/admin/technicians`)**: Onboard technicians (auto-generated `@ause.ph` email & temporary password), edit profiles/specialties/password resets, view active/completed jobs, reassign tickets, and activate/deactivate accounts.
- **Manage Customers (`/admin/customers`)**: CRM directory with repeat-client segmentation, total requests, lifetime spend, account activation/deactivation with confirmation guards, and admin password reset.
- **Export Reports (`/admin/reports`)**: Date-range, year/month, and billing-status filters with CSV and PDF report exports.
- **Activity Logs (`/admin/activity-logs`)**: Searchable audit log across Authentication, Repair Requests, Billing & Payments, Technicians, Customers, Dispatch, Account, and Security modules.
- **System Contract (`/admin/developer-contract`)**: Printable Software Development & System Turnover Agreement (`window.print()`).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), React Router DOM v7, Axios, Lucide React, React Hot Toast |
| **Backend** | Node.js, Express 5, MySQL / TiDB (`mysql2/promise`), JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `multer`, `pdfkit`, `nodemailer`, `dotenv`, `cors` |
| **Database** | MySQL / TiDB Cloud (`ause_db`) |

---

## Project Structure

```text
AUSE/
├── backend/
│   ├── package.json
│   ├── .env                         # Backend environment config (not committed)
│   ├── uploads/                     # Local image storage (/uploads)
│   └── src/
│       ├── server.js                # Express app entry point & route mounting
│       ├── config/
│       │   └── db.js                # MySQL connection pool & startup schema checks
│       ├── middleware/
│       │   ├── authMiddleware.js    # protect, adminOnly, technicianOnly JWT guards
│       │   └── uploadMiddleware.js  # Multer disk storage (JPG/JPEG/PNG/WEBP, 5MB)
│       ├── routes/                  # auth, request, admin, inquiry, technician, review, appliance, service
│       ├── controllers/             # Business logic for each module
│       └── utils/
│           ├── activityLogger.js    # Audit log writer
│           ├── mailer.js            # Branded HTML emails (OTP, updates, receipts)
│           ├── notificationHelper.js# Resilient in-app notifications
│           └── receiptPdf.js        # PDFKit Official Receipt & Service Report generators
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── App.jsx                  # Route definitions & role protection
        ├── api/axios.js             # Axios instance, JWT interceptor & PDF download helper
        ├── context/AuthContext.jsx  # Session state & auth actions
        ├── components/              # Layout, PublicNavbar, StatusBadge, Modals, AuthPanel
        └── pages/
            ├── public/              # LandingPage, LegalAgreement, DataPrivacy
            ├── auth/                # Login, Register
            ├── customer/            # CustomerDashboard, NewRequest, RequestDetails, Appliances, Profile
            ├── technician/          # TechnicianDashboard, TechnicianSchedule, TechnicianHistory
            └── admin/               # AdminDashboard, ManageRequests, Payments, ManageInquiries,
                                     # ManageTechnicians, ManageCustomers, ExportReports, ActivityLogs,
                                     # DeveloperContract

```

---

## Core Lifecycle Workflow

```text
Pending
  └─► Quoted (Admin issues itemized quote)
        ├─► Quote Rejected (Customer declines; diagnostic fee may apply)
        └─► Quote Approved (Customer approves quote)
              └─► Scheduled (Admin dispatches technician + date & arrival window)
                    ├─► Missed (Technician flags unfulfilled visit -> Admin reschedules back to Scheduled)
                    └─► In Progress (Technician starts on-site visit)
                          ├─► Quoted (Optional: Technician submits revised field quote + proof)
                          ├─► Missed (Unfinished on-site visit -> Admin reschedules back to Scheduled)
                          └─► Completed (Payment settled + work notes/photo/e-signature -> 30-Day Warranty)

```

*(Requests in `Pending`, `Approved`, `Quoted`, or `Quote Rejected` can also be `Cancelled` with a reason.)*

---

## API Endpoints

Base prefix: `/api` (Health check: `GET /api/health`)

| Module | Endpoints |
| --- | --- |
| **Auth** (`/api/auth`) | `POST /send-verification`, `POST /verify-email`, `POST /register`, `POST /login`, `GET /profile`, `PUT /profile`, `PUT /change-password` |
| **Requests** (`/api/requests`) | `POST /`, `GET /my-requests`, `GET /`, `GET /:id`, `PUT /:id/status`, `PUT /:id/quote`, `PUT /:id/quote-response`, `PUT /:id/schedule`, `PUT /:id/reschedule`, `PUT /:id/cancel`, `GET /:id/quotation-items`, `PUT /:id/quotation-items`, `GET /:id/receipt`, `POST /:id/claim-warranty` |
| **Admin** (`/api/admin`) | `GET /notifications`, `PUT /notifications/read-all`, `PUT /notifications/:id/read`, `GET /payments`, `POST /payments`, `GET /customers`, `PUT /customers/:id/status`, `PUT /customers/:id/reset-password`, `GET /reports`, `GET /reports/pdf`, `GET /activity-logs`, `GET /reviews`, `GET /technicians`, `GET /technicians/:id/jobs`, `POST /technicians`, `PUT /technicians/:id`, `PUT /technicians/:id/status`, `PUT /requests/:id/assign` |
| **Technician** (`/api/technician`) | `GET /my-jobs`, `PUT /duty-status`, `PUT /jobs/:id/start`, `PUT /jobs/:id/complete`, `GET /history`, `PUT /jobs/:id/quote` |
| **Services** (`/api/services`) | `GET /`, `POST /`, `PUT /sync`, `PUT /:id`, `DELETE /:id` |
| **Appliances** (`/api/appliances`) | `GET /`, `POST /`, `PUT /:id`, `DELETE /:id` |
| **Inquiries** (`/api/inquiries`) | `POST /`, `GET /published`, `GET /`, `PUT /:id`, `DELETE /:id` |
| **Reviews** (`/api/reviews`) | `GET /public`, `POST /` |

---

## Database Schema Overview

Primary database: `ause_db` (MySQL / TiDB Cloud).

* **Core tables**: `users`, `repair_requests`, `quotation_items`, `payments`, `notifications`, `inquiries`, `activity_logs`
* **Auto-verified / auto-created tables** (via `backend/src/config/db.js` and `serviceController.js`):
* `reviews` (1–5 star verified reviews linked 1:1 to `repair_requests`)
* `customer_appliances` (saved customer units)
* `email_verifications` (6-digit OTP codes, cooldown & rate-limit tracking)
* `service_categories` (admin-managed appliance dropdown categories)



> **Note:** `backend/src/config/db.js` automatically runs `CREATE TABLE IF NOT EXISTS` and column checks for all tables at startup (a standalone reference copy is also available in `backend/schema.sql`).

---

## Local Setup & Installation

### Prerequisites

* Node.js (v18+ recommended)
* MySQL Server (running locally or remotely with `ause_db` imported)

### 1. Backend Setup

```bash
cd backend
npm install

```

Configure `backend/.env` with your database, JWT, and SMTP credentials, then run the backend server:

```bash
npm start
# or for development with auto-reload:
npm run dev

```

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev

```

To create a production build:

```bash
cd frontend
npm run build

```