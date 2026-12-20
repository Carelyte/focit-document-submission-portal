import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { database } from "../src/store.js";

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = process.env.SQLITE_DATABASE_PATH || path.join(backendDir, "data", "portal.sqlite");
const tables = ["users", "documents", "activity"];
let source;

try {
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`SQLite source database not found: ${sourcePath}`);
  }
  source = new DatabaseSync(sourcePath, { readOnly: true });

  const rows = Object.fromEntries(tables.map((table) => [
    table,
    source.prepare(`SELECT * FROM ${table}`).all()
  ]));
  const targetCounts = await database.query(`
    SELECT
      (SELECT count(*) FROM users) AS users,
      (SELECT count(*) FROM documents) AS documents,
      (SELECT count(*) FROM activity) AS activity
  `);
  if (Object.values(targetCounts.rows[0]).some((count) => Number(count) !== 0)) {
    throw new Error("PostgreSQL target must be empty before importing SQLite data");
  }

  const client = await database.connect();
  try {
    await client.query("BEGIN");
    for (const user of rows.users) {
      await client.query(`
        INSERT INTO users (id, name, matric, email, role, department, level, password_hash, password_salt)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `, [
        user.id, user.name, user.matric, user.email, user.role, user.department,
        user.level, user.password_hash, user.password_salt
      ]);
    }
    for (const document of rows.documents) {
      await client.query(`
        INSERT INTO documents (id, student_id, name, status, rejection_reason, file_name, storage_path, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
        document.id, document.student_id, document.name, document.status, document.rejection_reason,
        document.file_name, document.storage_path, document.updated_at
      ]);
    }
    for (const activity of rows.activity) {
      await client.query(`
        INSERT INTO activity (id, student_id, actor, action, document, at)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [activity.id, activity.student_id, activity.actor, activity.action, activity.document, activity.at]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  const migratedCounts = await database.query(`
    SELECT
      (SELECT count(*) FROM users) AS users,
      (SELECT count(*) FROM documents) AS documents,
      (SELECT count(*) FROM activity) AS activity
  `);
  for (const table of tables) {
    if (Number(migratedCounts.rows[0][table]) !== rows[table].length) {
      throw new Error(`Migration verification failed for ${table}`);
    }
  }
  console.log(`Migrated ${rows.users.length} users, ${rows.documents.length} documents, and ${rows.activity.length} activity entries.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  source?.close();
  await database.end();
}
