import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import multer from "multer";
import jwt from "jsonwebtoken";
import {
  addActivity,
  createUser,
  database,
  findDocumentForUser,
  findUserById,
  findUserByMatric,
  listSubmissions,
  publicUser,
  reviewDocument,
  updateDocumentUpload
} from "./store.js";

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.resolve(backendDir, "../.env"), quiet: true });

const app = express();
const port = process.env.PORT || 5000;
if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET must be configured in production");
}
const jwtSecret = process.env.JWT_SECRET || crypto.randomBytes(48).toString("hex");
const uploadDir = path.join(backendDir, "uploads");
const scrypt = promisify(crypto.scrypt);

function isUniqueConstraint(error) {
  return error?.code === "23505";
}

fs.mkdirSync(uploadDir, { recursive: true });
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5170" }));
app.use(express.json({ limit: "1mb" }));

const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (["application/pdf", "image/jpeg", "image/png"].includes(file.mimetype)) cb(null, true);
    else cb(new Error("Only PDF, JPG, and PNG files are accepted"));
  }
});

export async function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = await scrypt(password, salt, 64);
  return { hash: hash.toString("hex"), salt };
}

async function passwordMatches(password, user) {
  const { hash } = await hashPassword(password, user.password_salt);
  const storedHash = Buffer.from(user.password_hash, "hex");
  const candidateHash = Buffer.from(hash, "hex");
  return storedHash.length === candidateHash.length && crypto.timingSafeEqual(storedHash, candidateHash);
}

function validateStudentAccount(body) {
  const name = String(body.name || "").trim();
  const matric = String(body.matric || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const department = String(body.department || "").trim();
  const level = String(body.level || "").trim();
  const password = String(body.password || "");
  const errors = [];

  if (name.length < 2 || name.length > 100) errors.push("Enter your full name");
  if (!/^[a-zA-Z0-9/-]{5,24}$/.test(matric)) errors.push("Enter a valid matric number");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) errors.push("Enter a valid email address");
  if (department.length < 2 || department.length > 100) errors.push("Enter your department");
  if (!["100", "200", "300", "400", "500", "600"].includes(level)) errors.push("Choose your current level");
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{10,128}$/.test(password)) {
    errors.push("Password must be 10–128 characters and include an uppercase letter, a lowercase letter, and a number");
  }
  return { errors, account: { name, matric, email, department, level, password } };
}

async function seedStaffAccounts() {
  let accounts;
  try {
    accounts = JSON.parse(process.env.STAFF_ACCOUNTS_JSON || "[]");
  } catch {
    throw new Error("STAFF_ACCOUNTS_JSON must contain a valid JSON array");
  }
  if (!Array.isArray(accounts)) throw new Error("STAFF_ACCOUNTS_JSON must contain a JSON array");

  for (const account of accounts) {
    if (!["department", "faculty"].includes(account.role) || !account.name || !account.matric || !account.email || !account.department) {
      throw new Error("Each staff account needs a name, matric ID, email, department, and department or faculty role");
    }
    if (typeof account.password !== "string" || !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{10,128}$/.test(account.password)) {
      throw new Error(`Staff password for ${account.matric} must be 10–128 characters and include uppercase, lowercase, and a number`);
    }
    const { hash, salt } = await hashPassword(account.password);
    const existing = await findUserByMatric(account.matric);
    const id = existing?.id || crypto.randomUUID();
    await database.query(`
      INSERT INTO users (id, name, matric, email, role, department, level, password_hash, password_salt)
      VALUES ($1, $2, $3, $4, $5, $6, '', $7, $8)
      ON CONFLICT (id) DO UPDATE SET
        name = excluded.name, email = excluded.email, role = excluded.role,
        department = excluded.department, password_hash = excluded.password_hash,
        password_salt = excluded.password_salt
    `, [id, account.name.trim(), account.matric.trim(), account.email.trim().toLowerCase(),
      account.role, account.department.trim(), hash, salt]);
  }
}

await seedStaffAccounts();

async function authenticate(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ message: "Authentication required" });
  let payload;
  try {
    payload = jwt.verify(token, jwtSecret);
  } catch {
    return res.status(401).json({ message: "Invalid or expired session" });
  }
  try {
    const user = await findUserById(payload.id);
    if (!user) return res.status(401).json({ message: "Account is no longer available" });
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

function allow(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ message: "Access denied" });
    next();
  };
}

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.post("/api/auth/register", async (req, res, next) => {
  const { errors, account } = validateStudentAccount(req.body || {});
  if (errors.length) return res.status(400).json({ message: errors[0], errors });
  try {
    const { hash, salt } = await hashPassword(account.password);
    const user = {
      ...account,
      id: crypto.randomUUID(),
      role: "student",
      passwordHash: hash,
      passwordSalt: salt
    };
    await createUser(user);
    const token = jwt.sign({ id: user.id }, jwtSecret, { expiresIn: "8h" });
    res.status(201).json({ token, user: publicUser({ ...user, password_hash: hash, password_salt: salt }) });
  } catch (error) {
    if (isUniqueConstraint(error)) {
      return res.status(409).json({ message: "An account already exists with that matric number or email" });
    }
    next(error);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  const matric = String(req.body?.matric || "").trim();
  const password = String(req.body?.password || "");
  const role = String(req.body?.role || "");
  if (!matric || !password) return res.status(400).json({ message: "Enter your matric number and password" });
  if (!["student", "department", "faculty"].includes(role)) {
    return res.status(400).json({ message: "Choose your sign-in portal" });
  }
  try {
    const user = await findUserByMatric(matric);
    if (!user || user.role !== role || !(await passwordMatches(password, user))) {
      return res.status(401).json({ message: "Incorrect ID, password, or sign-in portal" });
    }
    const token = jwt.sign({ id: user.id }, jwtSecret, { expiresIn: "8h" });
    res.json({ token, user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

app.get("/api/me", authenticate, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

app.get("/api/submissions", authenticate, allow("student", "department", "faculty"), async (req, res) => {
  res.json(await listSubmissions(req.user));
});

app.post("/api/submissions/documents/:id", authenticate, allow("student"), async (req, res, next) => {
  const document = await findDocumentForUser(req.params.id, req.user);
  if (!document) return res.status(404).json({ message: "Document requirement not found" });
  req.document = document;
  next();
}, upload.single("document"), async (req, res) => {
  const { document } = req;
  if (!req.file) return res.status(400).json({ message: "A PDF or clear photo is required" });
  const updatedAt = new Date().toISOString();
  await updateDocumentUpload({
    id: document.id,
    studentId: req.user.id,
    fileName: req.file.originalname,
    storagePath: req.file.filename,
    updatedAt
  });
  await addActivity({
    id: crypto.randomUUID(),
    studentId: req.user.id,
    actor: req.user.name,
    action: "uploaded",
    document: document.name,
    at: updatedAt
  });
  res.status(201).json({
    document: {
      id: document.id, name: document.name, status: "pending",
      rejectionReason: null, fileName: req.file.originalname, hasFile: true, updatedAt
    }
  });
});

app.get("/api/submissions/documents/:id/file", authenticate, allow("student", "department", "faculty"), async (req, res, next) => {
  const document = await findDocumentForUser(req.params.id, req.user);
  if (!document || !document.storage_path || !document.file_name) {
    return res.status(404).json({ message: "Document file not found" });
  }
  const storedName = path.basename(document.storage_path);
  if (storedName !== document.storage_path) {
    return res.status(404).json({ message: "Document file not found" });
  }
  const filePath = path.join(uploadDir, storedName);
  if (!fs.existsSync(filePath)) return res.status(404).json({ message: "Document file not found" });

  const viewedAt = new Date().toISOString();
  await addActivity({
    id: crypto.randomUUID(),
    studentId: document.student_id,
    actor: req.user.name,
    action: "viewed",
    document: document.name,
    at: viewedAt
  });
  res.set({
    "Cache-Control": "private, no-store",
    "Content-Disposition": "inline"
  });
  res.sendFile(filePath);
});

app.patch("/api/submissions/documents/:id/review", authenticate, allow("department", "faculty"), async (req, res) => {
  const { status, reason } = req.body || {};
  if (!["approved", "rejected"].includes(status)) return res.status(400).json({ message: "Invalid status" });
  if (status === "rejected" && !String(reason || "").trim()) {
    return res.status(400).json({ message: "A rejection reason is mandatory" });
  }
  const document = await findDocumentForUser(req.params.id, req.user);
  if (!document) return res.status(404).json({ message: "Document requirement not found" });
  const updatedAt = new Date().toISOString();
  const rejectionReason = status === "rejected" ? String(reason).trim() : null;
  await reviewDocument({ id: document.id, status, rejectionReason, updatedAt });
  await addActivity({
    id: crypto.randomUUID(),
    studentId: document.student_id,
    actor: req.user.name,
    action: status,
    document: document.name,
    at: updatedAt
  });
  res.json({
    document: {
      id: document.id, name: document.name, status, rejectionReason,
      fileName: document.file_name, updatedAt
    }
  });
});

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({ message: error.code === "LIMIT_FILE_SIZE" ? "File exceeds the 5 MB limit" : error.message });
  }
  if (isUniqueConstraint(error)) {
    return res.status(409).json({ message: "An account already exists with that matric number or email" });
  }
  console.error(error);
  res.status(500).json({ message: "An unexpected server error occurred" });
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  app.listen(port, () => console.log(`FOCIT API running at http://localhost:${port}`));
}

export { app, database };
