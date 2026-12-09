# BuildRight Constructions — Construction Management System (CMS)

A web-based **Construction Management System** built with **Python, FastAPI, MySQL, SQLAlchemy, Alembic, Jinja2, HTML5, CSS3, and JavaScript** to centralize construction company operations across **Admin/Manager**, **Staff**, and **Customer** roles.

---

## 1. Project Overview

The Construction Management System (CMS) provides a centralized platform to manage and monitor residential construction company activities, including:

- Customers & Staff accounts with role-based access control
- Construction projects & 13-stage progress tracking
- Site progress updates & construction materials logging
- Educational offline payment requests & verification workflow
- Customer complaints submission & team resolution tracking
- Automated & broadcast system notifications

---

## 2. Technologies Used

| Technology | Purpose |
| :--- | :--- |
| **Python** | Backend programming language |
| **FastAPI** | Backend web framework & REST APIs |
| **MySQL** | Relational database management |
| **SQLAlchemy** | Database ORM and data modeling |
| **Alembic** | Database schema migrations |
| **Jinja2** | Server-side HTML template rendering |
| **HTML5** | Semantic web page structure |
| **CSS3** | Unified editorial & portal styling |
| **JavaScript** | Frontend API interactions & dynamic UI |
| **Uvicorn** | ASGI web server |
| **Git & GitHub** | Version control |

---

## 3. Architecture

The application follows a **modular layered architecture** separating presentation, routing/API controllers, security/utilities, and persistence:

```text
+-------------------------------------------------------------------+
|                        Client Browser                             |
|   Jinja2 HTML Templates + CSS3 (portal/customer/auth/home) + JS   |
+---------------------------------+---------------------------------+
                                  | HTTP / JSON (JWT Bearer Auth)
                                  v
+-------------------------------------------------------------------+
|                     FastAPI Application (main.py)                 |
|                                                                   |
|  +---------------------------+  +------------------------------+  |
|  |   Page Routes (Jinja2)    |  |     API Routers (routers/)   |  |
|  |  /, /login, /register     |  |  auth, admin, projects,      |  |
|  |  /customer/*, /staff/*    |  |  staff, customer, materials, |  |
|  |  /admin/*                 |  |  progress, payments,         |  |
|  +---------------------------+  |  complaints, notifications   |  |
|                                 +--------------+---------------+  |
|                                                |                  |
|  +---------------------------------------------v---------------+  |
|  |             Validation & Security Layer                     |  |
|  |   schemas.py (Pydantic) | utils/security.py (JWT/bcrypt)    |  |
|  |   utils/dependencies.py | utils/notifications.py            |  |
|  +---------------------------------------------+---------------+  |
+------------------------------------------------|------------------+
                                                 | SQLAlchemy ORM
                                                 v
+-------------------------------------------------------------------+
|                 Data & Migration Layer                            |
|   models.py + database.py + alembic/versions/*  --->  MySQL DB    |
+-------------------------------------------------------------------+
```

### Role-Based Access Control (RBAC)

- **Admin / Manager (`admin`)**: Full system oversight — manage staff and customers, create/edit projects, assign staff, update stages, post progress updates, manage materials, create/verify payment requests, resolve complaints, and send system notifications.
- **Staff (`staff`)**: Project-scoped execution — view assigned projects, update stage statuses, publish progress updates, log materials, create/verify payment requests for assigned projects, respond to assigned complaints, and view notifications.
- **Customer (`customer`)**: Self-service homeowner portal — view personal projects, track overall completion and 13 construction stages, view progress updates and materials used, review payment requests/history, submit/track complaints, and receive notifications.

---

## 4. Main Modules & Payment Workflow

### Modules
1. **Authentication** (`/auth/register`, `/auth/login`): Bcrypt password hashing and JWT bearer token authentication.
2. **Dashboards**: Dedicated portals for Admin (`/admin/dashboard-page`), Staff (`/staff/dashboard`), and Customer (`/customer/dashboard`).
3. **Project Management**: Create/edit projects, auto-generate 13 construction stages, and assign staff members.
4. **Staff Management**: Onboard site staff with designations and toggle active status.
5. **Customer Management**: Searchable customer directory with active/inactive account controls.
6. **Progress Management**: Stage-level status tracking (`Pending`, `In progress`, `Completed`) plus dated progress updates.
7. **Material Management**: Track material name, quantity, unit, price, and supplier per project.
8. **Payment Management**: Milestone payment requests and settlement verification.
9. **Complaint Management**: Customers submit project complaints; Admin and assigned Staff respond and update status (`Pending`, `In Progress`, `Resolved`, `Rejected`).
10. **Notification Management**: Automatic notifications on project creation, staff assignment, stage/progress updates, payments, and complaints, plus Admin broadcast notifications.

### Payment Workflow (Offline Educational Model)
1. Admin or assigned Staff creates a payment request for a project (`Pending`).
2. Customer receives a notification and views the requested amount on `/customer/payments-page`.
3. Customer completes payment outside the website using an agreed method (UPI, bank transfer, or cash).
4. Admin or assigned Staff verifies and updates the payment status to `Paid` or `Rejected` (with a required rejection reason).
5. Customer receives an automated notification and sees the updated payment status.

---

## 5. Project Structure

```text
Construction_Management_System/
├── main.py                        # FastAPI app entry point, static mount, HTML page routes
├── database.py                    # SQLAlchemy engine, SessionLocal, Base, get_database dependency
├── models.py                      # ORM models (User, Customer, Staff, Project, ProjectStage,
│                                  #   ProjectAssignment, Payment, ProgressUpdate, Material,
│                                  #   Complaint, Notification)
├── schemas.py                     # Pydantic request validation schemas
├── create_admin.py                # CLI helper to seed the initial admin account
├── create_staff.py                # CLI helper to seed a sample staff account
├── requirements.txt               # Python package dependencies
├── alembic.ini                    # Alembic configuration
├── alembic/
│   ├── env.py                     # Alembic migration environment
│   └── versions/                  # Database migration scripts
├── routers/
│   ├── auth.py                    # Registration & JWT login endpoints
│   ├── admin.py                   # Admin stats, staff, customers, projects, stages
│   ├── projects.py                # Project updates & staff assignment endpoints
│   ├── staff.py                   # Staff assigned projects & stage update endpoints
│   ├── customer.py                # Customer projects & payment history endpoints
│   ├── progress.py                # Construction progress update endpoints
│   ├── materials.py               # Project material tracking endpoints
│   ├── payments.py                # Payment request creation & Paid/Rejected verification
│   ├── complaints.py              # Customer complaints & staff/admin responses
│   ├── notifications.py           # User inbox, unread counts, read actions, admin broadcast
│   └── project_images.py          # Staff/admin property photo uploads & customer gallery
├── utils/
│   ├── security.py                # Bcrypt hashing & JWT token creation
│   ├── dependencies.py            # Current user extraction & require_role RBAC guard
│   └── notifications.py           # Shared notification creation helpers
├── templates/
│   ├── base.html                  # Base Jinja2 layout
│   ├── home.html                  # Public landing page
│   ├── login.html                 # Unified login page
│   ├── register.html              # Customer registration page
│   ├── customer_dashboard.html    # Customer portal (projects, complaints, notifications)
│   ├── customer_payments.html     # Customer payment history & summary
│   ├── staff_dashboard.html       # Staff portal (projects, progress, materials, payments, complaints, notifications)
│   ├── admin_dashboard.html       # Admin executive overview, complaints & notifications
│   ├── admin_staff.html           # Admin staff management
│   ├── admin_customers.html       # Admin customer directory
│   ├── admin_projects.html        # Admin project creation & list
│   ├── admin_project_detail.html  # Project stages, staff assignment, progress, materials & payments
│   ├── admin_materials.html       # Admin material log
│   ├── admin_images.html          # Admin property & site images gallery/upload
│   ├── admin_payments.html        # Admin payment requests & verification
│   └── partials/                  # Shared admin topbar, navigation, and portal footer
└── static/
    ├── css/                       # style.css, theme.css, auth.css, portal.css,
    │                              # customer_dashboard.css, dashboard.css, complaints.css
    ├── js/                        # Modular vanilla JS per page + notifications_ui.js
    └── images/                    # Hero and portal background images
└── uploads/
    └── project_images/            # Uploaded house & property progress photos
```

---

## 6. Setup and Installation Steps

### Prerequisites
- **Python 3.10+**
- **MySQL Server** (running locally or accessible via network)
- **Git**

### Step 1: Clone the Repository
```bash
git clone <your-repository-url>
cd Construction_Management_System
```

### Step 2: Create and Activate a Virtual Environment
**Windows (PowerShell):**
```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

**macOS / Linux:**
```bash
python3 -m venv venv
source venv/bin/activate
```

### Step 3: Install Dependencies
```bash
pip install -r requirements.txt
```

### Step 4: Configure Environment Variables
Create a `.env` file in the project root directory with your MySQL connection string and JWT secret key:
```env
DATABASE_URL=mysql+pymysql://<username>:<password>@localhost:3306/<database_name>
SECRET_KEY=<your-strong-random-secret-key>
```
Ensure the target MySQL database exists before running migrations:
```sql
CREATE DATABASE construction_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### Step 5: Run Database Migrations
```bash
alembic upgrade head
```

### Step 6: Seed Initial Admin & Sample Staff (Optional)
```bash
python create_admin.py
python create_staff.py
```
- Default seeded admin: `admin` / `admin@123`
- Default seeded staff: `staff1` / `staff@123`
- Customers can register directly from `/register`.

### Step 7: Run the Application
```bash
uvicorn main:app --reload
```
Open your browser and visit:
- **Home Page**: `http://127.0.0.1:8000/`
- **Login**: `http://127.0.0.1:8000/login`
- **API Docs (Swagger UI)**: `http://127.0.0.1:8000/docs`

---

## 7. Future Enhancements

- Online payment gateway integration
- PDF invoice generation
- Construction site photo uploads
- Email and SMS notifications
- Advanced project reports and analytics
- Real-time project progress tracking
- Material stock alerts
