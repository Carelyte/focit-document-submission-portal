# FOCIT Document Submission Portal

A responsive web portal for student document submissions, department verification, and faculty final approval. Requires Node.js 22.13 or newer.

## Project structure

- `frontend/` - React + Vite interface
- `frontend/public/screenshots/` - illustrative landing-page previews with sample information
- `backend/` - Express REST API
- `backend/uploads/` - private document storage location

## Setup

```powershell
npm install
npm run dev
```

- Frontend: http://localhost:5170
- API: http://localhost:5000

The portal opens on a public landing page with separate sign-in routes for each role:

- `/login/student` - student sign in; students can register at `/register`
- `/login/department` - department staff sign in
- `/login/faculty` - faculty administrator sign in
- `/portal` - authenticated workspace

Each sign-in page submits its expected role, and the API checks that the account role matches before issuing a session.

Install PostgreSQL and create a dedicated login role and two empty databases (for example, in pgAdmin's Query Tool). Run each `CREATE` statement separately:

```sql
CREATE ROLE focit_app LOGIN PASSWORD 'replace-with-a-long-password';
CREATE DATABASE focit_portal OWNER focit_app;
CREATE DATABASE focit_portal_test OWNER focit_app;
```

Copy `.env.example` to `.env` and use the same role/password in both connection strings. Pick a URL-safe password (letters and numbers avoid URL-encoding issues), and configure a unique, long `JWT_SECRET` before running the API. The API creates its tables on startup. Keep `.env` private and never commit database credentials.

The backend uses PostgreSQL for user accounts, password hashes, document statuses, and audit entries. Uploaded files remain in the private `backend/uploads/` directory.

### Migrating an existing SQLite database

Stop the running API, back up `backend/data/portal.sqlite` and `backend/uploads/`, configure `DATABASE_URL` for an empty PostgreSQL database, then run:

```powershell
npm run migrate:sqlite -w backend
```

The migration copies users, documents, and activity in one transaction and verifies the row counts. Existing uploaded files stay in `backend/uploads/`; their database references are preserved. Keep the backups until you have verified sign-in, document previews, and reviews against PostgreSQL. Do not start the API against a populated PostgreSQL database before running the migration if you intend to import SQLite data.

### Tests

Tests load `TEST_DATABASE_URL` from `.env` and refuse to run unless it points to a separate database whose name ends in `_test`. The test suite clears its tables, so never point it at production or a database containing data you need.

```powershell
npm test
```


## Included workflow

Student upload -> department review -> faculty final approval -> clearance slip.
Rejected files require a reason and remain visible to the student for correction and resubmission.

## Accounts

Students create an account with their name, matric number, email, department, level, and a password. Passwords must be at least 10 characters and contain uppercase and lowercase letters and a number. Passwords are stored as salted scrypt hashes. A student can sign in only with both their matric number and password; their submissions and activity are isolated to their account.

Staff accounts are provisioned by the faculty and can be configured in `.env` using `STAFF_ACCOUNTS_JSON`, for example:

```json
[
  {
    "name": "Department Admin",
    "matric": "CS-DEPT-01",
    "email": "department-admin@example.edu",
    "role": "department",
    "department": "Computer Science",
    "password": "ReplaceThisWithAStrongPassword1"
  },
  {
    "name": "Faculty Admin",
    "matric": "FOCIT-ADMIN",
    "email": "faculty-admin@example.edu",
    "role": "faculty",
    "department": "Faculty of Computing",
    "password": "ReplaceThisWithAnotherStrong2"
  }
]
```

Only staff credentials supplied by the faculty are accepted; no shared demo accounts are enabled.
