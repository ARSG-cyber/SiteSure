# SiteSure — Construction Project Workflow, Quality & Defect Management Platform

> **"Every Project. Every Detail. Under Control."**

SiteSure is a full-stack B2B construction operations, task tracking, site inspection, and defect lifecycle management platform built for small and medium-sized construction organizations. Developed as a 5th Semester Software Design and Architecture (SDA) project at **Government College University Faisalabad (GCUF)**.

---

## 1. Problem Statement & Objectives

Construction teams frequently rely on fragmented WhatsApp groups, spreadsheets, paper inspection logs, and unorganized phone photo galleries. This causes lost accountability, missing evidence, delayed defect fixes, and lack of management visibility.

**SiteSure solves this by providing:**
- Centralized multi-tenant organization workspaces with strict backend isolation.
- Six-role RBAC (`COMPANY_ADMIN`, `PROJECT_MANAGER`, `ENGINEER`, `SUPERVISOR`, `WORKER`, `SUBCONTRACTOR`).
- Automatic project progress calculation (`completed_tasks / total_tasks`).
- An auditable, transaction-protected **8-state Defect Lifecycle State Machine** with separation of duties and permanent status history.
- Site Inspections with structured findings and one-click conversion into defects (with duplicate conversion prevention).
- Evidence management supporting local storage and S3/MinIO-compatible object storage.
- Real-time operational dashboards, in-app notifications, and CSV-exportable reports.

---

## 2. Technology Stack

### Frontend
- **React 18** + **TypeScript** + **Vite**
- **Tailwind CSS** (Industrial Minimalism + Modern Editorial design system)
- **React Router** (`react-router-dom`)
- **TanStack Query** (`@tanstack/react-query`)
- **React Hook Form** + **Zod**
- **Lucide React**, **Recharts**, **date-fns**, **Axios**
- **Vitest** + **React Testing Library**

### Backend (Modular Monolith)
- **Node.js** + **Express.js** (Clean Layered Modular Monolith)
- **PostgreSQL 18** (`pg` connection pooling & explicit SQL transactions)
- **JWT** (Access + Rotating Refresh Tokens) + **BCrypt** password hashing
- **Zod** request validation, **Helmet**, **CORS**, **express-rate-limit**
- **Multer** + **AWS SDK S3 Client** (S3/MinIO-compatible with local upload fallback)
- **Vitest** + **Supertest**

---

## 3. System Architecture (Modular Monolith)

The backend is structured as a single deployable **Modular Monolith** with strict separation across four internal layers per module:
1. **Presentation Layer** (`*.routes.js`, `*.controller.js`, `*.validation.js`) — HTTP routing, Zod schema validation, standardized JSON envelopes.
2. **Application / Service Layer** (`*.service.js`, `authorizationService.js`, `defect.workflow.js`) — business rules, RBAC enforcement, organization/project isolation, transaction boundaries.
3. **Domain Layer** (`common/enums`, `defect.workflow.js`) — state machine transition rules and domain constraints.
4. **Data Access Layer** (`*.repository.js`, `config/database.js`) — parameterized PostgreSQL queries and relational persistence.

```mermaid
flowchart TB
  Client["React + TypeScript SPA (Vite / Tailwind / TanStack Query)"]
  API["Express.js REST API (/api/v1)"]
  AuthMW["JWT Auth & Rate Limiting Middleware"]
  RBAC["Centralized Authorization Service (6 Roles + Org/Project Isolation)"]

  subgraph Modules["Backend Modular Monolith"]
    MAuth["Auth Module"]
    MOrg["Organization & Users"]
    MProj["Projects & Team"]
    MTask["Tasks & Assignments"]
    MDef["Defects & Workflow State Machine"]
    MInsp["Inspections & Findings"]
    MNotif["Notifications & Activity Log"]
    MRep["Dashboards & Reporting"]
    MStore["Storage Service (Local / S3 MinIO)"]
  end

  DB[("PostgreSQL 18 (18 Normalized Tables, UUID PKs)")]
  Obj["Object Storage (Local Uploads / MinIO S3)"]

  Client -->|HTTPS / JSON & Multipart| API
  API --> AuthMW --> RBAC --> Modules
  Modules --> DB
  MStore --> Obj
```

---

## 4. Component Diagram

```mermaid
flowchart LR
  subgraph Frontend["frontend/src"]
    App["App.tsx + ProtectedRoute"]
    Ctx["AuthContext"]
    Layout["AppLayout / Sidebar / Topbar"]
    Pages["Pages (Dashboard, Projects, Tasks, Defects, Inspections, Reports, Settings)"]
    Services["API Services (Axios + Token Refresh Interceptor)"]
    UI["Reusable UI (DataTable, Modal, Badge, Avatar, Button)"]
    App --> Ctx
    App --> Layout --> Pages
    Pages --> UI
    Pages --> Services
  end

  subgraph Backend["backend/src"]
    Controllers["Module Controllers & Zod Validators"]
    ServicesBE["Module Services & DefectWorkflow"]
    Repos["Module Repositories"]
    Controllers --> ServicesBE --> Repos
  end

  Services -->|"/api/v1/*"| Controllers
```

---

## 5. Use Case Diagram

```mermaid
flowchart LR
  Admin(["Company Admin"])
  PM(["Project Manager"])
  Eng(["Engineer"])
  Sup(["Supervisor"])
  Wrk(["Worker"])
  Sub(["Subcontractor"])

  UC1["Manage Organization & Users"]
  UC2["Create & Manage Projects / Team"]
  UC3["Create & Assign Tasks"]
  UC4["Update Assigned Task Status"]
  UC5["Schedule Inspections & Record Findings"]
  UC6["Report & Assign Defects"]
  UC7["Fix Defects & Upload Correction Photos"]
  UC8["Verify or Reject Corrections"]
  UC9["View Reports & Export CSV"]

  Admin --> UC1
  Admin --> UC2
  Admin --> UC3
  Admin --> UC5
  Admin --> UC6
  Admin --> UC9

  PM --> UC2
  PM --> UC3
  PM --> UC5
  PM --> UC6
  PM --> UC8
  PM --> UC9

  Eng --> UC3
  Eng --> UC5
  Eng --> UC6
  Eng --> UC8
  Eng --> UC9

  Sup --> UC4
  Sup --> UC6
  Sup --> UC9

  Wrk --> UC4
  Wrk --> UC7

  Sub --> UC4
  Sub --> UC7
```

---

## 6. Defect Lifecycle State Machine

```mermaid
stateDiagram-v2
  [*] --> REPORTED : Report Defect
  REPORTED --> ASSIGNED : Assign Responsible Person
  REPORTED --> CANCELLED : Cancel (Mandatory Reason)
  ASSIGNED --> IN_PROGRESS : Start Correction
  ASSIGNED --> CANCELLED : Cancel (Mandatory Reason)
  IN_PROGRESS --> SUBMITTED_FOR_VERIFICATION : Submit Correction + Photos
  SUBMITTED_FOR_VERIFICATION --> VERIFIED : Verify (Engineer / PM != Corrector)
  SUBMITTED_FOR_VERIFICATION --> REJECTED : Reject (Mandatory Reason)
  REJECTED --> IN_PROGRESS : Resume Correction
  VERIFIED --> CLOSED : Close Verified Defect
  CLOSED --> [*]
  CANCELLED --> [*]
```

**Enforced Business Rules:**
1. A defect cannot enter `IN_PROGRESS` without an assigned responsible person.
2. The user who submitted the correction (`corrected_by`) cannot verify or reject that same correction.
3. Only `ENGINEER` or `PROJECT_MANAGER` can verify or reject a submitted correction.
4. A defect cannot enter `CLOSED` until it is `VERIFIED`.
5. Rejection and cancellation require mandatory reasons.
6. Cancellation is permitted only from `REPORTED` or `ASSIGNED`.
7. Every status change atomically writes an immutable row to `defect_status_history`.

---

## 7. Entity Relationship Diagram (PostgreSQL)

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERSHIPS : has
  USERS ||--|| ORGANIZATION_MEMBERSHIPS : holds
  ORGANIZATIONS ||--o{ PROJECTS : owns
  PROJECTS ||--o{ PROJECT_MEMBERS : includes
  USERS ||--o{ PROJECT_MEMBERS : assigned_to
  PROJECTS ||--o{ TASKS : contains
  TASKS ||--o{ TASK_ASSIGNMENTS : tracks
  PROJECTS ||--o{ DEFECTS : tracks
  DEFECTS ||--o{ DEFECT_EVIDENCE : has
  DEFECTS ||--o{ DEFECT_COMMENTS : has
  DEFECTS ||--o{ DEFECT_STATUS_HISTORY : audits
  PROJECTS ||--o{ INSPECTIONS : schedules
  INSPECTIONS ||--o{ INSPECTION_FINDINGS : records
  INSPECTIONS ||--o{ INSPECTION_EVIDENCE : attaches
  INSPECTION_FINDINGS ||--o| DEFECTS : converts_to
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ REFRESH_TOKENS : owns
  USERS ||--o{ PASSWORD_RESET_TOKENS : requests
  ORGANIZATIONS ||--o{ ACTIVITY_LOGS : logs
```

---

## 8. Installation & Running Locally

### Prerequisites
- **Node.js** v20+ (`v24.12.0` verified)
- **PostgreSQL** 16+ (`PostgreSQL 18` verified)
- Optional: **Docker** (`docker-compose.yml` provided for PostgreSQL + MinIO S3 storage)

### 1. Environment Configuration
Inspect `backend/.env` (created from `backend/.env.example`):
```env
NODE_ENV=development
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=sitesure
DB_TEST_NAME=sitesure_test
DB_USER=postgres
DB_PASSWORD=Rehm@n123
CORS_ORIGIN=http://localhost:5173
STORAGE_PROVIDER=local
```
To use MinIO / S3 storage instead of local disk, start `docker compose up -d minio` and set `STORAGE_PROVIDER=s3`.

### 2. Database Setup, Migrations & Seed Data
```bash
cd backend
npm install
npm run migrate
npm run seed
```

### 3. Run Backend API
```bash
cd backend
npm run dev
# Runs on http://localhost:5000
```

### 4. Run Frontend App
```bash
cd frontend
npm install
npm run dev
# Runs on http://localhost:5173 (proxies /api and /uploads to localhost:5000)
```

---

## 9. Development Demo Credentials

Seeded Organization: **SiteSure Construction Group** (Password for all accounts: `Password123!`)

| Role | Name | Email |
| :--- | :--- | :--- |
| `COMPANY_ADMIN` | Tariq Mahmood | `admin@sitesure.dev` |
| `PROJECT_MANAGER` | Ayesha Siddiqui | `pm@sitesure.dev` |
| `ENGINEER` | Bilal Ahmed | `engineer@sitesure.dev` |
| `SUPERVISOR` | Kamran Raza | `supervisor@sitesure.dev` |
| `WORKER` | Usman Ali | `worker@sitesure.dev` |
| `SUBCONTRACTOR` | Apex MEP Contractors | `subcontractor@sitesure.dev` |

---

## 10. Running Tests

### Backend Integration Tests (Vitest + Supertest against `sitesure_test`)
```bash
cd backend
npm test
```

### Frontend Component & Build Checks (TypeScript + Vitest + React Testing Library)
```bash
cd frontend
npm run build
npm test
```

---

## 11. REST API Reference (`/api/v1`)

| Module | Endpoints |
| :--- | :--- |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /auth/me`, `PATCH /auth/me` |
| **Organizations** | `GET /organizations/current`, `PATCH /organizations/current`, `GET /organizations/current/members`, `POST /organizations/current/members`, `PATCH /organizations/current/members/:id`, `DELETE /organizations/current/members/:id` |
| **Projects & Team** | `GET /projects`, `POST /projects`, `GET /projects/:id`, `PATCH /projects/:id`, `DELETE /projects/:id`, `GET /projects/:id/overview`, `GET /projects/:id/members`, `POST /projects/:id/members`, `DELETE /projects/:id/members/:userId`, `GET /team` |
| **Tasks** | `GET /tasks`, `POST /tasks`, `GET /tasks/:id`, `PATCH /tasks/:id`, `DELETE /tasks/:id`, `PATCH /tasks/:id/status` |
| **Defects** | `GET /defects`, `POST /defects`, `GET /defects/:id`, `PATCH /defects/:id`, `DELETE /defects/:id`, `POST /defects/:id/assign`, `POST /defects/:id/start`, `POST /defects/:id/submit-for-verification`, `POST /defects/:id/verify`, `POST /defects/:id/reject`, `POST /defects/:id/close`, `POST /defects/:id/cancel`, `GET /defects/:id/history`, `GET /defects/:id/comments`, `POST /defects/:id/comments`, `POST /defects/:id/evidence` |
| **Inspections** | `GET /inspections`, `POST /inspections`, `GET /inspections/:id`, `PATCH /inspections/:id`, `POST /inspections/:id/complete`, `POST /inspections/:id/findings`, `POST /inspections/findings/:id/convert-to-defect` |
| **Notifications** | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` |
| **Reports & Dashboard** | `GET /dashboard`, `GET /reports/projects`, `GET /reports/tasks`, `GET /reports/defects`, `GET /reports/inspections`, `GET /reports/team` |

---

## 12. Future Enhancements (Out of MVP Scope)
- AI-assisted visual defect classification
- BIM 3D model coordinate pinning
- Native mobile companion apps & offline-first sync
- Subcontractor financial billing & ERP integration

---

## 13. Team Contribution (GCUF — 5th Semester SDA Project)
- **System Architecture & Database Design:** Modular monolith design, 18-table PostgreSQL ERD, RBAC matrix.
- **Backend Engineering:** Auth/JWT rotation, Task & Project progress services, Defect Lifecycle State Machine, Inspection-to-Defect pipeline.
- **Frontend & UI/UX Engineering:** Industrial Minimalism design system, React + TypeScript workspace, Recharts analytics, evidence galleries.
- **QA & Testing:** Backend Supertest integration suites and React Testing Library component tests.
