import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthShell from "./AuthShell";
import PasswordInput from "./PasswordInput";
import { PortalIcon } from "./PortalIcon";

export default function RoleLoginForm({ role, roleTitle, eyebrow, title, description }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const idLabel = role === "student" ? "Matric number" : "Staff ID";
  const idPlaceholder = role === "student" ? "Enter your matric number" : "Enter your staff ID";

  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matric: identifier, password, role })
      });
      const body = await response.json();
      if (!response.ok) {
        setError(body.message || "Unable to sign in.");
        return;
      }
      if (body.user.role !== role) {
        setError(`This account does not have ${roleTitle} access. Choose the correct sign-in page.`);
        return;
      }
      localStorage.setItem("focit_token", body.token);
      navigate("/portal", { replace: true });
    } catch {
      setError("Could not reach the portal. Check your connection and try again.");
    }
  }

  return (
    <AuthShell eyebrow={eyebrow} title={title} description={description}>
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor={`${role}-identifier`}>{idLabel}</label>
        <input
          id={`${role}-identifier`}
          name={role === "student" ? "matric" : "staffId"}
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          placeholder={idPlaceholder}
          autoComplete="username"
          required
        />
        <label htmlFor={`${role}-password`}>Password</label>
        <PasswordInput
          id={`${role}-password`}
          name="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Enter your password"
          autoComplete="current-password"
          required
        />
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="primary-btn" type="submit">Sign in to {roleTitle.toLowerCase()} portal <PortalIcon name="arrow" /></button>
      </form>
      {role === "student"
        ? <p className="auth-switch">New student? <Link to="/register">Create an account</Link></p>
        : <p className="staff-note">Staff accounts are created by the faculty. Contact your portal administrator if you need access.</p>}
    </AuthShell>
  );
}
