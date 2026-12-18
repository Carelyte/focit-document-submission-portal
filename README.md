# FOCIT Document Submission Portal

A responsive web portal for student document submissions, department verification, and faculty final approval. Requires Node.js 22.13 or newer.

## Project structure

- `frontend/` - React + Vite interface
- `backend/` - Express REST API
- `backend/uploads/` - private document storage location

## Setup

```powershell
npm install
npm run dev
```

- Frontend: http://localhost:5170
- API: http://localhost:5000

Copy `.env.example` to `.env` before running the API.
Set a unique, long `JWT_SECRET` in `.env` before deployment. The app persists user accounts, password hashes, document statuses, and audit entries in a local SQLite database at `backend/data/portal.sqlite`.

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
