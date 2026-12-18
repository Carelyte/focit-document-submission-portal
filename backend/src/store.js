import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import dotenv from "dotenv";

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.resolve(backendDir, "../.env"), quiet: true });
const databasePath = process.env.DATABASE_PATH || path.join(backendDir, "data", "portal.sqlite");
fs.mkdirSync(path.dirname(databasePath), { recursive: true });

export const database = new DatabaseSync(databasePath);

database.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    matric TEXT NOT NULL COLLATE NOCASE UNIQUE,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    role TEXT NOT NULL CHECK (role IN ('student', 'department', 'faculty')),
    department TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL
  );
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

export function findUserByMatric(matric) {
  return database.prepare("SELECT * FROM users WHERE matric = ?").get(matric);
}

export function findUserById(id) {
  return database.prepare("SELECT * FROM users WHERE id = ?").get(id);
}

export function createUser(user) {
  const insertUser = database.prepare(`
    INSERT INTO users (id, name, matric, email, role, department, level, password_hash, password_salt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertDocument = database.prepare(`
    INSERT INTO documents (id, student_id, name, status, updated_at)
    VALUES (?, ?, ?, 'pending', ?)
  `);
  database.exec("BEGIN IMMEDIATE");
  try {
    insertUser.run(
      user.id, user.name, user.matric, user.email, user.role,
      user.department, user.level, user.passwordHash, user.passwordSalt
    );
    if (user.role === "student") {
      const now = new Date().toISOString();
      requirements.forEach((name, index) => insertDocument.run(`${user.id}-doc-${index + 1}`, user.id, name, now));
    }
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export function addActivity({ id, studentId, actor, action, document, at }) {
  database.prepare(`
    INSERT INTO activity (id, student_id, actor, action, document, at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, studentId, actor, action, document, at);
}

export function findDocumentForUser(documentId, user) {
  let sql = `
    SELECT documents.*, users.name AS student_name, users.matric AS student_matric,
      users.department AS student_department
    FROM documents JOIN users ON users.id = documents.student_id
    WHERE documents.id = ?
  `;
  const params = [documentId];
  if (user.role === "student") {
    sql += " AND documents.student_id = ?";
    params.push(user.id);
  } else if (user.role === "department") {
    sql += " AND users.department = ?";
    params.push(user.department);
  }
  return database.prepare(sql).get(...params);
}

export function listSubmissions(user) {
  const params = [];
  let filter = "";
  if (user.role === "student") {
    filter = "WHERE documents.student_id = ?";
    params.push(user.id);
  } else if (user.role === "department") {
    filter = "WHERE users.department = ?";
    params.push(user.department);
  }

  const documents = database.prepare(`
    SELECT documents.id, documents.name, documents.status,
      documents.rejection_reason AS rejectionReason,
      documents.file_name AS fileName, documents.updated_at AS updatedAt,
      documents.storage_path IS NOT NULL AS hasFile,
      users.id AS studentId, users.name AS studentName, users.matric AS studentMatric,
      users.department AS studentDepartment, users.level AS studentLevel
    FROM documents JOIN users ON users.id = documents.student_id
    ${filter}
    ORDER BY users.name, documents.name
  `).all(...params);

  const activityFilter = user.role === "student"
    ? "WHERE activity.student_id = ?"
    : user.role === "department" ? "WHERE users.department = ?" : "";
  const activityParams = user.role === "student" ? [user.id] : user.role === "department" ? [user.department] : [];
  const activity = database.prepare(`
    SELECT activity.id, activity.actor, activity.action, activity.document, activity.at
    FROM activity JOIN users ON users.id = activity.student_id
    ${activityFilter}
    ORDER BY activity.at DESC LIMIT 50
  `).all(...activityParams);

  return {
    session: { id: "session-2026", name: "2025/2026 Registration", deadline: "2026-12-18", status: "active" },
    documents,
    activity
  };
}
