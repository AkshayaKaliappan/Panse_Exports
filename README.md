# PANSE EXPORTS MANAGEMENT PORTAL
### Camera & Battery Installation and Service Management Portal

A complete, production-ready full-stack enterprise web application designed for **Panse Exports** to manage camera and battery installations, warranties, technician field dispatch, customer 360° profiles, partial billing ledgers, in-app notifications, and business analytics.

---

## 1. System Architecture

- **Frontend**: React 19 + Vite (Single Page Application, responsive, Light/Dark mode).
- **Backend**: Node.js + Express.js REST API with centralized validation, JWT authentication, and role-based access control (RBAC).
- **Database**: MySQL 8.0 relational database with Prisma ORM (foreign keys, transaction safety, unique constraints, and database indexes).
- **Architecture Pattern**: Decoupled Client-Server Architecture communicating via secure HTTPS REST APIs.

```
┌─────────────────────────────────┐
│     Vercel Production Host      │
│  React 19 + Vite + Tailwind CSS │
└──────────────┬──────────────────┘
               │ HTTPS REST APIs (Axios)
┌──────────────▼──────────────────┐
│     MilesWeb Application Host   │
│  Node.js + Express.js + Prisma  │
└──────────────┬──────────────────┘
               │ Connection Pool
┌──────────────▼──────────────────┐
│      MySQL 8.0 Database         │
│  Relational Tables & Constraints│
└─────────────────────────────────┘
```

---

## 2. Design System – Blue Floral Palette

The portal strictly follows the custom **Blue Floral** color palette:

| Color Name | Hex Code | Primary Usage |
| :--- | :--- | :--- |
| **Deep Navy** | `#153A50` | Sidebar background, primary brand headers, prominent card titles |
| **Steel Blue** | `#568094` | Primary interactive buttons, active navigation states, primary charts |
| **Muted Blue** | `#719BAF` | Secondary headers, subtle accents, progress bars |
| **Soft Blue** | `#87B1C8` | Selected states, pending indicators, hover accents |
| **Powder Blue** | `#AAD0E2` | Subtle highlights, active badges, soft backgrounds |
| **Off-White / Light** | `#F4F7F9` | Main portal canvas background |
| **Dark Navy Canvas** | `#0F1E29` | Dark mode application canvas |

---

## 3. Project Structure

```
panse-exports/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          # Database models, relations & constraints
│   │   └── seed.js                # Database seeder with initial & demo users
│   ├── src/
│   │   ├── controllers/           # Modular business controllers
│   │   │   ├── authController.js
│   │   │   ├── customerController.js
│   │   │   ├── employeeController.js
│   │   │   ├── installationController.js
│   │   │   ├── serviceRequestController.js
│   │   │   ├── followUpController.js
│   │   │   ├── billingController.js
│   │   │   ├── notificationController.js
│   │   │   ├── dashboardController.js
│   │   │   ├── reportController.js
│   │   │   ├── userController.js
│   │   │   ├── searchController.js
│   │   │   ├── settingsController.js
│   │   │   └── activityController.js
│   │   ├── middleware/            # Auth, RBAC, Validation & Error Handlers
│   │   │   ├── authMiddleware.js
│   │   │   ├── roleMiddleware.js
│   │   │   ├── validationMiddleware.js
│   │   │   └── errorMiddleware.js
│   │   ├── routes/                # Express API route modules
│   │   ├── utils/                 # ID generators, warranty calculator, logger
│   │   └── server.js              # Application entrypoint & CORS configuration
│   ├── .env                       # Local environment variables
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── api/                   # Centralized Axios client & API endpoints
│   │   │   ├── axios.js
│   │   │   └── index.js
│   │   ├── context/               # AuthContext & ThemeContext
│   │   ├── components/            # Layout, Sidebar, TopBar, Badges, Dialogs
│   │   ├── pages/                 # All 15 functional application pages
│   │   │   ├── Login.jsx          # Redesigned minimal login with role selection
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Customers.jsx
│   │   │   ├── CustomerDetail.jsx
│   │   │   ├── Employees.jsx
│   │   │   ├── Installations.jsx
│   │   │   ├── ServiceRequests.jsx
│   │   │   ├── FollowUps.jsx
│   │   │   ├── Billing.jsx
│   │   │   ├── GlobalSearch.jsx
│   │   │   ├── Reports.jsx
│   │   │   ├── UserManagement.jsx
│   │   │   ├── Notifications.jsx
│   │   │   ├── ActivityHistory.jsx
│   │   │   └── Settings.jsx
│   │   ├── App.jsx                # Router & role-based route protection
│   │   ├── main.jsx
│   │   └── index.css              # Custom styling & Tailwind directives
│   ├── index.html
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── package.json
├── start-portal.bat               # 1-Click complete launcher (DB + Backend + Frontend)
├── init-db.bat                    # Windows 1-click database initialization
├── start-backend.bat              # Windows 1-click backend runner
├── start-frontend.bat             # Windows 1-click frontend runner
└── README.md
```

---

## 4. Key Business Logic & Automations

### 1. Secure Role Selection & Verification
- The redesigned login page includes a clean role selector (`Owner`, `Admin`, `Technician`).
- **Security Rule**: The backend strictly validates that the selected role matches the user's registered role in the database. Role mismatches are rejected with HTTP 403.

### 2. Installation to Billing Automation
- Saving a new installation automatically creates the hardware record, computes the warranty expiry date, and redirects immediately to **Billing** with prefilled installation ID, customer ID, customer name, and product.
- **Rule**: Exactly 1 Installation = 1 Billing record, strictly enforced via MySQL unique constraint.

### 3. Automatic Warranty Tracking
- **Warranty Expiry Date** = `Installed Date + Warranty Years`.
- **Status Calculation**:
  - `Active`: Current date < Expiry date.
  - `Inactive`: Current date >= Expiry date.
  - `Expiring Soon`: Active and expiring within the next 30 days.

### 4. Critical Status Synchronization (Follow-ups & Service Requests)
- When a field technician marks a follow-up task as **Pending** or **Completed**, the corresponding **Service Request** status updates synchronously in real time without requiring administrator approval.
- An in-app notification is automatically triggered to notify administrators.

### 5. Multi-Step Partial Payments
- Support for multiple installment payments against a single installation billing ledger.
- Prevents overpayment through strict validation (`sum(payments) <= totalAmount`).
- Real-time outstanding balance calculation in Indian Rupees (₹).

---

## 5. Quick Start (Windows 1-Click)

Simply double-click **`start-portal.bat`** in the root directory. It will:
1. Ensure the MySQL database is running.
2. Launch the Node.js Express backend on `http://localhost:5000`.
3. Launch the Vite React frontend on `http://localhost:5173`.
4. Open your browser directly to the portal.
