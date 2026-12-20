import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import dotenv from "dotenv";

const { Pool } = pg;
const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.resolve(backendDir, "../.env"), quiet: true });

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be configured to connect to PostgreSQL");
}

export const database = new Pool({ connectionString: process.env.DATABASE_URL });

await database.query(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    matric TEXT NOT NULL,
    email TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('student', 'department', 'faculty')),
    department TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS users_matric_lower_unique ON users (lower(matric));
  CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users (lower(email));
  CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
    rejection_reason TEXT,
    file_name TEXT,
    storage_path TEXT,
    updated_at TEXT NOT NULL,
    UNIQUE(student_id, name)
  );
  CREATE TABLE IF NOT EXISTS activity (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    document TEXT NOT NULL,
    at TEXT NOT NULL
  );
`);

export const requirements = [
  "Payment receipts",
  "Anti cult form",
  "Letter of attestation",
  "Lacaca slip",
  "Admission letter slip (JAMB)",
  "Admission letter slip (institution)"
];

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    matric: user.matric,
    email: user.email,
    role: user.role,
    department: user.department,
    level: user.level
  };
}

export async function findUserByMatric(matric) {
  const result = await database.query("SELECT * FROM users WHERE lower(matric) = lower($1)", [matric]);
  return result.rows[0];
}

export async function findUserById(id) {
  const result = await database.query("SELECT * FROM users WHERE id = $1", [id]);
  return result.rows[0];
}

export async function createUser(user) {
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    await client.query(`
      INSERT INTO users (id, name, matric, email, role, department, level, password_hash, password_salt)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `, [
      user.id, user.name, user.matric, user.email, user.role,
      user.department, user.level, user.passwordHash, user.passwordSalt
    ]);
    if (user.role === "student") {
      const now = new Date().toISOString();
      for (const [index, name] of requirements.entries()) {
        await client.query(`
          INSERT INTO documents (id, student_id, name, status, updated_at)
          VALUES ($1, $2, $3, 'pending', $4)
        `, [`${user.id}-doc-${index + 1}`, user.id, name, now]);
      }
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function addActivity({ id, studentId, actor, action, document, at }) {
  await database.query(`
    INSERT INTO activity (id, student_id, actor, action, document, at)
    VALUES ($1, $2, $3, $4, $5, $6)
  `, [id, studentId, actor, action, document, at]);
}

export async function findDocumentForUser(documentId, user) {
  let sql = `
    SELECT documents.*, users.name AS student_name, users.matric AS student_matric,
      users.department AS student_department
    FROM documents JOIN users ON users.id = documents.student_id
    WHERE documents.id = $1
  `;
  const params = [documentId];
  if (user.role === "student") {
    sql += " AND documents.student_id = $2";
    params.push(user.id);
  } else if (user.role === "department") {
    sql += " AND users.department = $2";
    params.push(user.department);
  }
  const result = await database.query(sql, params);
  return result.rows[0];
}

export async function updateDocumentUpload({ id, studentId, fileName, storagePath, updatedAt }) {
  await database.query(`
    UPDATE documents SET status = 'pending', rejection_reason = NULL,
      file_name = $1, storage_path = $2, updated_at = $3
    WHERE id = $4 AND student_id = $5
  `, [fileName, storagePath, updatedAt, id, studentId]);
}

export async function reviewDocument({ id, status, rejectionReason, updatedAt }) {
  await database.query(`
    UPDATE documents SET status = $1, rejection_reason = $2, updated_at = $3 WHERE id = $4
  `, [status, rejectionReason, updatedAt, id]);
}

export async function listSubmissions(user) {
  const params = [];
  let filter = "";
  if (user.role === "student") {
    filter = "WHERE documents.student_id = $1";
    params.push(user.id);
  } else if (user.role === "department") {
    filter = "WHERE users.department = $1";
    params.push(user.department);
  }

  const documentResult = await database.query(`
    SELECT documents.id, documents.name, documents.status,
      documents.rejection_reason AS "rejectionReason",
      documents.file_name AS "fileName", documents.updated_at AS "updatedAt",
      (documents.storage_path IS NOT NULL) AS "hasFile",
      users.id AS "studentId", users.name AS "studentName", users.matric AS "studentMatric",
      users.department AS "studentDepartment", users.level AS "studentLevel"
    FROM documents JOIN users ON users.id = documents.student_id
    ${filter}
    ORDER BY users.name, documents.name
  `, params);

  const activityFilter = user.role === "student"
    ? "WHERE activity.student_id = $1"
    : user.role === "department" ? "WHERE users.department = $1" : "";
  const activityParams = user.role === "student" ? [user.id] : user.role === "department" ? [user.department] : [];
  const activityResult = await database.query(`
    SELECT activity.id, activity.actor, activity.action, activity.document, activity.at
    FROM activity JOIN users ON users.id = activity.student_id
    ${activityFilter}
    ORDER BY activity.at DESC LIMIT 50
  `, activityParams);

  return {
    session: { id: "session-2026", name: "2025/2026 Registration", deadline: "2026-12-18", status: "active" },
    documents: documentResult.rows,
    activity: activityResult.rows
  };
}
