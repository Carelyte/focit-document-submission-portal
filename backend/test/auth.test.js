import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.env"), quiet: true });
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) {
  throw new Error("Set TEST_DATABASE_URL to a dedicated PostgreSQL database whose name ends in _test");
}
const testDatabaseName = new URL(testDatabaseUrl).pathname.slice(1);
if (!testDatabaseName.endsWith("_test")) {
  throw new Error("TEST_DATABASE_URL must point to a database whose name ends in _test");
}
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET = crypto.randomBytes(48).toString("hex");
process.env.STAFF_ACCOUNTS_JSON = JSON.stringify([
  {
    name: "Faculty Admin",
    matric: "FOCIT-ADMIN",
    email: "faculty@example.edu",
    role: "faculty",
    department: "Faculty of Computing",
    password: "AsecureFaculty123"
  },
  {
    name: "Computer Science Admin",
    matric: "CS-ADMIN",
    email: "cs-admin@example.edu",
    role: "department",
    department: "Computer Science",
    password: "AsecureDepartment123"
  },
  {
    name: "Other Department Admin",
    matric: "OTHER-ADMIN",
    email: "other-admin@example.edu",
    role: "department",
    department: "Information Systems",
    password: "AsecureOtherDept123"
  }
]);

const { database } = await import("../src/store.js");
await database.query("TRUNCATE TABLE activity, documents, users CASCADE");
const { app } = await import("../src/server.js");
const server = app.listen(0);
await new Promise((resolve) => server.once("listening", resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}`;

async function request(endpoint, options = {}) {
  const response = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    body: options.body && typeof options.body !== "string" ? JSON.stringify(options.body) : options.body
  });
  return { response, body: await response.json() };
}

const student = {
  name: "Ada Student",
  matric: "220404001",
  email: "ada@example.edu",
  department: "Computer Science",
  level: "300",
  password: "AsecurePassword123"
};

let studentToken;
let studentDocumentId;
let otherStudentToken;

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  const uploadedFiles = await database.query("SELECT storage_path FROM documents WHERE storage_path IS NOT NULL");
  const uploadDirectory = path.resolve("uploads");
  for (const { storage_path: storagePath } of uploadedFiles.rows) {
    fs.rmSync(path.join(uploadDirectory, path.basename(storagePath)), { force: true });
  }
  await database.end();
});

test("matric number alone cannot sign in", async () => {
  const { response } = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ matric: student.matric, role: "student" })
  });
  assert.equal(response.status, 400);
});

test("registration creates a private account and its own checklist", async () => {
  const { response, body } = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(student)
  });
  assert.equal(response.status, 201);
  assert.equal(body.user.matric, student.matric);
  assert.equal("password" in body.user, false);
  assert.equal("password_hash" in body.user, false);
  const storedPassword = (await database.query(
    "SELECT password_hash, password_salt FROM users WHERE id = $1", [body.user.id]
  )).rows[0];
  assert.notEqual(storedPassword.password_hash, student.password);
  assert.equal(storedPassword.password_hash.length, 128);
  assert.equal(storedPassword.password_salt.length, 32);
  studentToken = body.token;

  const submissions = await request("/api/submissions", {
    headers: { Authorization: `Bearer ${studentToken}` }
  });
  assert.equal(submissions.response.status, 200);
  assert.equal(submissions.body.documents.length, 6);
  assert.ok(submissions.body.documents.every((document) => document.studentId === body.user.id));
  studentDocumentId = submissions.body.documents[0].id;
});

test("sign-in requires the correct password and duplicate accounts are rejected", async () => {
  const wrongPassword = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ matric: student.matric, password: "IncorrectPassword123", role: "student" })
  });
  assert.equal(wrongPassword.response.status, 401);

  const correctPassword = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ matric: student.matric, password: student.password, role: "student" })
  });
  assert.equal(correctPassword.response.status, 200);

  const wrongPortal = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ matric: student.matric, password: student.password, role: "faculty" })
  });
  assert.equal(wrongPortal.response.status, 401);

  const missingRole = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: { matric: student.matric, password: student.password }
  });
  assert.equal(missingRole.response.status, 400);

  const duplicate = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: { ...student, email: "another@example.edu" }
  });
  assert.equal(duplicate.response.status, 409);
});

test("each student can see only their own submissions", async () => {
  const otherRegistration = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: { ...student, matric: "220404002", email: "another@example.edu" }
  });
  assert.equal(otherRegistration.response.status, 201);
  otherStudentToken = otherRegistration.body.token;

  const ownSubmissions = await request("/api/submissions", {
    headers: { Authorization: `Bearer ${studentToken}` }
  });
  const foreignUpload = await fetch(`${baseUrl}/api/submissions/documents/${ownSubmissions.body.documents[0].id}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${otherRegistration.body.token}` },
    body: new FormData()
  });
  assert.equal(foreignUpload.status, 404);

  const stillOwnSubmissions = await request("/api/submissions", {
    headers: { Authorization: `Bearer ${studentToken}` }
  });
  assert.equal(stillOwnSubmissions.body.documents.length, 6);
  assert.ok(stillOwnSubmissions.body.documents.every((document) => document.studentMatric === student.matric));
});

test("only signed-in users within their access scope can preview uploaded documents", async () => {
  const form = new FormData();
  form.append("document", new Blob(["%PDF-1.4\nFOCIT test document\n%%EOF"], { type: "application/pdf" }), "payment-receipt.pdf");
  const uploadResponse = await fetch(`${baseUrl}/api/submissions/documents/${studentDocumentId}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${studentToken}` },
    body: form
  });
  assert.equal(uploadResponse.status, 201);

  const studentPreview = await fetch(`${baseUrl}/api/submissions/documents/${studentDocumentId}/file`, {
    headers: { Authorization: `Bearer ${studentToken}` }
  });
  assert.equal(studentPreview.status, 200);
  assert.equal(studentPreview.headers.get("content-type").split(";")[0], "application/pdf");
  assert.equal(studentPreview.headers.get("content-disposition"), "inline");
  assert.match(await studentPreview.text(), /FOCIT test document/);

  const anonymousPreview = await fetch(`${baseUrl}/api/submissions/documents/${studentDocumentId}/file`);
  assert.equal(anonymousPreview.status, 401);

  const otherStudentPreview = await fetch(`${baseUrl}/api/submissions/documents/${studentDocumentId}/file`, {
    headers: { Authorization: `Bearer ${otherStudentToken}` }
  });
  assert.equal(otherStudentPreview.status, 404);

  const departmentLogin = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: { matric: "CS-ADMIN", password: "AsecureDepartment123", role: "department" }
  });
  const departmentPreview = await fetch(`${baseUrl}/api/submissions/documents/${studentDocumentId}/file`, {
    headers: { Authorization: `Bearer ${departmentLogin.body.token}` }
  });
  assert.equal(departmentPreview.status, 200);

  const otherDepartmentLogin = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: { matric: "OTHER-ADMIN", password: "AsecureOtherDept123", role: "department" }
  });
  const otherDepartmentPreview = await fetch(`${baseUrl}/api/submissions/documents/${studentDocumentId}/file`, {
    headers: { Authorization: `Bearer ${otherDepartmentLogin.body.token}` }
  });
  assert.equal(otherDepartmentPreview.status, 404);

  const facultyLogin = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: { matric: "FOCIT-ADMIN", password: "AsecureFaculty123", role: "faculty" }
  });
  const facultyPreview = await fetch(`${baseUrl}/api/submissions/documents/${studentDocumentId}/file`, {
    headers: { Authorization: `Bearer ${facultyLogin.body.token}` }
  });
  assert.equal(facultyPreview.status, 200);

  const submissions = await request("/api/submissions", {
    headers: { Authorization: `Bearer ${studentToken}` }
  });
  assert.ok(submissions.body.activity.some((item) => item.action === "viewed"));
});
