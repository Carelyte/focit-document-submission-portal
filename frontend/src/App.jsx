import { useEffect, useRef, useState } from "react";

const levels = ["100", "200", "300", "400", "500", "600"];

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("focit_token"));
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("focit_theme");
    const initialTheme = savedTheme || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.dataset.theme = initialTheme;
    return initialTheme;
  });
  const [user, setUser] = useState(null);
  const [data, setData] = useState(null);
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ matric: "", password: "" });
  const [error, setError] = useState("");
  const [active, setActive] = useState("Overview");
  const [uploadingDocument, setUploadingDocument] = useState(null);
  const [preview, setPreview] = useState(null);
  const [viewingDocumentId, setViewingDocumentId] = useState(null);

  useEffect(() => {
    if (!preview?.url) return;
    return () => URL.revokeObjectURL(preview.url);
  }, [preview?.url]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("focit_theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!token) return;
    fetch("/api/me", { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch(() => logout());
  }, [token]);

  useEffect(() => {
    if (!token) return;
    fetch("/api/submissions", { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then(setData)
      .catch(() => setError("Unable to load your submissions. Please sign in again."));
  }, [token]);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submitAuth(event) {
    event.preventDefault();
    setError("");
    const registering = mode === "register";
    if (registering && form.password !== form.confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    const payload = registering
      ? {
          name: form.name,
          matric: form.matric,
          email: form.email,
          department: form.department,
          level: form.level,
          password: form.password
        }
      : { matric: form.matric, password: form.password };

    try {
      const response = await fetch(registering ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const body = await response.json();
      if (!response.ok) {
        setError(body.message || "Unable to access your account.");
        return;
      }
      localStorage.setItem("focit_token", body.token);
      setToken(body.token);
    } catch {
      setError("Could not reach the portal. Check your connection and try again.");
    }
  }

  function logout() {
    localStorage.removeItem("focit_token");
    setToken(null);
    setUser(null);
    setData(null);
  }

  async function upload(document, file) {
    const formData = new FormData();
    formData.append("document", file);
    try {
      const response = await fetch(`/api/submissions/documents/${document.id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const body = await response.json();
      if (!response.ok) {
        setError(body.message || "Unable to upload this file.");
        return false;
      }
      setError("");
      setData((current) => ({
        ...current,
        documents: current.documents.map((item) => item.id === document.id ? body.document : item)
      }));
      return true;
    } catch {
      setError("Could not upload the file. Check your connection and try again.");
      return false;
    }
  }

  async function viewDocument(document) {
    setError("");
    setViewingDocumentId(document.id);
    try {
      const response = await fetch(`/api/submissions/documents/${document.id}/file`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) {
        const body = await response.json();
        setError(body.message || "Unable to open this document.");
        return;
      }
      const file = await response.blob();
      if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type)) {
        setError("This document format cannot be previewed.");
        return;
      }
      setPreview({
        url: URL.createObjectURL(file),
        fileName: document.fileName,
        contentType: file.type
      });
    } catch {
      setError("Could not load this document. Check your connection and try again.");
    } finally {
      setViewingDocumentId(null);
    }
  }

  function closePreview() {
    setPreview(null);
  }

  async function review(documentId, status) {
    const reason = status === "rejected" ? window.prompt("Enter a clear reason for rejection:") : "";
    if (status === "rejected" && !reason?.trim()) return;
    const response = await fetch(`/api/submissions/documents/${documentId}/review`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status, reason })
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.message || "Unable to update this document.");
      return;
    }
    setData((current) => ({
      ...current,
      documents: current.documents.map((item) => item.id === documentId
        ? { ...item, ...body.document }
        : item)
    }));
  }

  if (!token) {
    const registering = mode === "register";
    return (
      <main className="auth-page">
        <header className="auth-brand">
          <div className="brand-mark">FC</div>
          <div>
            <strong>FOCIT Portal</strong>
            <span>Faculty of Computing &amp; Information Technology</span>
          </div>
          <ThemeToggle theme={theme} onToggle={() => setTheme(theme === "dark" ? "light" : "dark")} />
        </header>
        <section className="auth-card">
          <div className="auth-icon"><UploadIcon /></div>
          <span className="eyebrow">{registering ? "Student registration" : "Welcome back"}</span>
          <h1>{registering ? "Create your account" : "Sign in to your account"}</h1>
          <p className="auth-intro">{registering
            ? "Enter your details to set up a private account for your submissions."
            : "Your matric number and password keep your profile private."}</p>
          <form className="auth-form" onSubmit={submitAuth}>
            {registering && (
              <>
                <label htmlFor="name">Full name</label>
                <input id="name" name="name" value={form.name || ""} onChange={updateField} placeholder="As shown on your school records" autoComplete="name" required />
              </>
            )}
            <label htmlFor="matric">Matric number</label>
            <input id="matric" name="matric" value={form.matric} onChange={updateField} placeholder="Enter your matric number" autoComplete="username" required />
            {registering && (
              <>
                <label htmlFor="email">Email address</label>
                <input id="email" name="email" type="email" value={form.email || ""} onChange={updateField} placeholder="you@example.com" autoComplete="email" required />
                <div className="field-pair">
                  <div>
                    <label htmlFor="department">Department</label>
                    <input id="department" name="department" value={form.department || ""} onChange={updateField} placeholder="Your department" required />
                  </div>
                  <div>
                    <label htmlFor="level">Current level</label>
                    <select id="level" name="level" value={form.level || ""} onChange={updateField} required>
                      <option value="" disabled>Select level</option>
                      {levels.map((level) => <option key={level} value={level}>{level} level</option>)}
                    </select>
                  </div>
                </div>
              </>
            )}
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" value={form.password} onChange={updateField} placeholder={registering ? "At least 10 characters" : "Enter your password"} autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 10 : undefined} required />
            {registering && (
              <>
                <p className="password-hint">Use at least 10 characters, including uppercase, lowercase, and a number.</p>
                <label htmlFor="confirmPassword">Confirm password</label>
                <input id="confirmPassword" name="confirmPassword" type="password" value={form.confirmPassword || ""} onChange={updateField} placeholder="Enter your password again" autoComplete="new-password" required />
              </>
            )}
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="primary-btn" type="submit">{registering ? "Create account" : "Sign in"}</button>
          </form>
          <div className="auth-switch">
            {registering ? "Already have an account?" : "New student?"}
            <button type="button" onClick={() => { setError(""); setMode(registering ? "login" : "register"); }}>
              {registering ? "Sign in" : "Create account"}
            </button>
          </div>
          {!registering && <p className="staff-note">Department and faculty admins sign in with their staff ID and password.</p>}
        </section>
        <footer className="auth-footer">Your account is private. Never share your password with anyone.</footer>
      </main>
    );
  }

  if (!user || !data) {
    return <main className="loading-page"><div className="loading-spinner" /><span>Loading your secure workspace...</span></main>;
  }

  const counts = {
    approved: data.documents.filter((document) => document.status === "approved").length,
    pending: data.documents.filter((document) => document.status === "pending").length,
    rejected: data.documents.filter((document) => document.status === "rejected").length
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand"><div className="brand-mark small">FC</div><span>FOCIT Portal</span></div>
        <nav>
          {["Overview", "Documents", "Activity"].map((item) => (
            <button key={item} className={active === item ? "nav-item active" : "nav-item"} onClick={() => setActive(item)}>
              <span className="nav-dot" />{item}
            </button>
          ))}
        </nav>
        <button className="logout-btn" onClick={logout}>Sign out</button>
      </aside>
      <section className="workspace">
        <header className="topbar">
          <div><p>{data.session.name}</p><h1>{active}</h1></div>
          <div className="topbar-actions">
            <ThemeToggle theme={theme} onToggle={() => setTheme(theme === "dark" ? "light" : "dark")} />
            <div className="profile">
              <div className="avatar">{user.name.charAt(0)}</div>
              <div><strong>{user.name}</strong><span>{user.role} · {user.department}</span></div>
            </div>
          </div>
        </header>
        {error && <div className="page-error" role="alert">{error}<button onClick={() => setError("")}>Dismiss</button></div>}
        {active === "Overview" && (
          <main className="content">
            <div className="notice"><div><strong>Submission deadline</strong><p>Complete and resubmit your documents before {data.session.deadline}.</p></div><b>Registration session</b></div>
            <div className="stat-grid">
              <Stat label="Approved" value={counts.approved} tone="green" />
              <Stat label="Pending review" value={counts.pending} tone="amber" />
              <Stat label="Needs attention" value={counts.rejected} tone="red" />
            </div>
            <Documents data={data} user={user} onUpload={setUploadingDocument} onReview={review} onView={viewDocument} viewingDocumentId={viewingDocumentId} />
            <Activity data={data} />
          </main>
        )}
        {active === "Documents" && <main className="content"><Documents data={data} user={user} onUpload={setUploadingDocument} onReview={review} onView={viewDocument} viewingDocumentId={viewingDocumentId} expanded /></main>}
        {active === "Activity" && <main className="content"><Activity data={data} expanded /></main>}
      </section>
      {uploadingDocument && (
        <UploadDialog
          document={uploadingDocument}
          onClose={() => setUploadingDocument(null)}
          onUpload={upload}
        />
      )}
      {preview && <DocumentPreview preview={preview} onClose={closePreview} />}
    </div>
  );
}

function UploadIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5" /></svg>;
}

function ThemeToggle({ theme, onToggle }) {
  const nextTheme = theme === "dark" ? "light" : "dark";
  return (
    <button className="theme-toggle" type="button" onClick={onToggle} aria-label={`Switch to ${nextTheme} mode`} title={`Switch to ${nextTheme} mode`}>
      {theme === "dark"
        ? <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></svg>
        : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.4A8.5 8.5 0 0 1 8.6 3.8 8.5 8.5 0 1 0 20.2 15.4Z" /></svg>}
    </button>
  );
}

function Stat({ label, value, tone }) {
  return <article className={`stat ${tone}`}><span>{label}</span><strong>{value}</strong></article>;
}

function Documents({ data, user, onUpload, onReview, onView, viewingDocumentId, expanded = false }) {
  const [query, setQuery] = useState("");
  const records = data.documents.filter((document) => {
    if (!query) return true;
    return `${document.studentName || ""} ${document.studentMatric || ""} ${document.name}`.toLowerCase().includes(query.toLowerCase());
  });
  return (
    <section className="panel">
      <div className="panel-heading">
        <div><span className="eyebrow">Required checklist</span><h2>{user.role === "student" ? "My documents" : "Student documents"}</h2></div>
        <span className="count">{records.length} items</span>
      </div>
      {user.role !== "student" && (
        <div className="search-wrap"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search students or documents" aria-label="Search students or documents" /></div>
      )}
      <div className="document-list">
        {records.length === 0 && <p className="empty-state">No documents match your search.</p>}
        {records.map((document) => (
          <article className="document-row" key={document.id}>
            <div className="file-icon">{document.status === "approved" ? "✓" : "PDF"}</div>
            <div className="document-name">
              {document.studentName && <span className="student-label">{document.studentName} · {document.studentMatric}</span>}
              <strong>{document.name}</strong>
              {document.rejectionReason && <p className="rejection">{document.rejectionReason}</p>}
              <span>{document.fileName || "Not uploaded"}</span>
            </div>
            <Status status={document.status} />
            <div className="document-actions">
              {document.hasFile && (
                <button className="view-btn" onClick={() => onView(document)} disabled={viewingDocumentId === document.id}>
                  {viewingDocumentId === document.id ? "Opening..." : "View file"}
                </button>
              )}
              {user.role === "student" && (document.status === "rejected" || !document.fileName) && (
                <button className="upload-btn" onClick={() => onUpload(document)}>Upload file</button>
              )}
              {user.role !== "student" && document.status === "pending" && document.hasFile && (
                <><button className="approve-btn" onClick={() => onReview(document.id, "approved")}>Approve</button><button className="reject-btn" onClick={() => onReview(document.id, "rejected")}>Reject</button></>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function DocumentPreview({ preview, onClose }) {
  const isImage = preview.contentType.startsWith("image/");
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="preview-dialog" role="dialog" aria-modal="true" aria-labelledby="preview-title">
        <header className="upload-dialog-header">
          <div className="upload-dialog-icon"><FileIcon /></div>
          <div><h2 id="preview-title">Review document</h2><p>{preview.fileName}</p></div>
          <button className="close-dialog" onClick={onClose} aria-label="Close document preview">×</button>
        </header>
        <div className="preview-content">
          {isImage
            ? <img src={preview.url} alt={preview.fileName} />
            : <iframe src={preview.url} title={`Preview of ${preview.fileName}`} />}
        </div>
        <footer className="upload-dialog-footer">
          <a className="download-btn" href={preview.url} download={preview.fileName}>Download</a>
          <button className="upload-confirm-btn" onClick={onClose}>Done</button>
        </footer>
      </section>
    </div>
  );
}

function FileIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.75h7l4 4v12.5H7a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" /><path d="M14 3.75v4h4M8 13h8m-8 3h8" /></svg>;
}

function Status({ status }) {
  return <span className={`status ${status}`}>{status}</span>;
}

function Activity({ data, expanded = false }) {
  return (
    <section className="panel activity-panel">
      <div className="panel-heading"><div><span className="eyebrow">Audit trail</span><h2>Recent activity</h2></div></div>
      {data.activity.slice(0, expanded ? undefined : 3).map((item) => (
        <div className="activity-row" key={item.id}>
          <span className="activity-dot" />
          <div><strong>{item.actor} {item.action}</strong><p>{item.document}</p></div>
          <time>{new Date(item.at).toLocaleDateString("en-NG")}</time>
        </div>
      ))}
      {data.activity.length === 0 && <p className="empty-state">No activity yet. It will appear here as your documents are reviewed.</p>}
    </section>
  );
}

function UploadDialog({ document, onClose, onUpload }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [busy, setBusy] = useState(false);

  function chooseFile(candidate) {
    if (!candidate) return;
    const accepted = ["application/pdf", "image/jpeg", "image/png"].includes(candidate.type);
    if (!accepted) {
      setUploadError("Choose a PDF, JPG, or PNG file.");
      setFile(null);
      return;
    }
    if (candidate.size > 5 * 1024 * 1024) {
      setUploadError("This file is larger than the 5 MB limit.");
      setFile(null);
      return;
    }
    setUploadError("");
    setFile(candidate);
  }

  async function submitUpload() {
    if (!file) return;
    setBusy(true);
    const success = await onUpload(document, file);
    setBusy(false);
    if (success) onClose();
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="upload-dialog" role="dialog" aria-modal="true" aria-labelledby="upload-title">
        <header className="upload-dialog-header">
          <div className="upload-dialog-icon"><UploadIcon /></div>
          <div><h2 id="upload-title">Upload file</h2><p>{document.name}</p></div>
          <button className="close-dialog" onClick={onClose} aria-label="Close upload dialog">×</button>
        </header>
        <button
          type="button"
          className={`drop-zone${dragging ? " dragging" : ""}`}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files[0]); }}
        >
          <span className="drop-icon"><UploadIcon /></span>
          <strong>Choose a file or drag &amp; drop it here</strong>
          <span>PDF, JPG, or PNG · Maximum 5 MB</span>
        </button>
        <input ref={inputRef} type="file" accept=".pdf,image/jpeg,image/png" hidden onChange={(event) => chooseFile(event.target.files[0])} />
        {uploadError && <p className="upload-error" role="alert">{uploadError}</p>}
        {file && (
          <div className="selected-file">
            <div className="selected-file-icon">PDF</div>
            <div className="selected-file-info"><strong>{file.name}</strong><span>{(file.size / (1024 * 1024)).toFixed(2)} MB · Ready to upload</span></div>
            <button className="remove-file" onClick={() => setFile(null)} aria-label="Remove selected file">×</button>
          </div>
        )}
        <footer className="upload-dialog-footer">
          <button className="cancel-btn" onClick={onClose}>Cancel</button>
          <button className="upload-confirm-btn" disabled={!file || busy} onClick={submitUpload}>{busy ? "Uploading..." : "Upload file"}</button>
        </footer>
      </section>
    </div>
  );
}
