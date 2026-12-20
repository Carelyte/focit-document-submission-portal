import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import PasswordInput from "../components/PasswordInput";
import { levels } from "../shared/levels";

export default function StudentRegistrationPage() {
  const [form, setForm] = useState({
    name: "",
    matric: "",
    email: "",
    department: "",
    level: "",
    password: "",
    confirmPassword: ""
  });
  const [error, setError] = useState("");
  const navigate = useNavigate();

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          matric: form.matric,
          email: form.email,
          department: form.department,
          level: form.level,
          password: form.password
        })
      });
      const body = await response.json();
      if (!response.ok) {
        setError(body.message || "Unable to create your account.");
        return;
      }
      localStorage.setItem("focit_token", body.token);
      navigate("/portal", { replace: true });
    } catch {
      setError("Could not reach the portal. Check your connection and try again.");
    }
  }

  return (
    <AuthShell
      eyebrow="STUDENT SERVICES"
      title="Create your student account"
      description="Set up your private profile to submit and track faculty clearance documents."
      backTo="/login/student"
      backLabel="Back to student sign in"
    >
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor="name">Full name</label>
        <input id="name" name="name" value={form.name} onChange={updateField} placeholder="As shown on your school records" autoComplete="name" required />
        <label htmlFor="matric">Matric number</label>
        <input id="matric" name="matric" value={form.matric} onChange={updateField} placeholder="Enter your matric number" autoComplete="username" required />
        <label htmlFor="email">Email address</label>
        <input id="email" name="email" type="email" value={form.email} onChange={updateField} placeholder="you@example.com" autoComplete="email" required />
        <div className="field-pair">
          <div>
            <label htmlFor="department">Department</label>
            <input id="department" name="department" value={form.department} onChange={updateField} placeholder="Your department" required />
          </div>
          <div>
            <label htmlFor="level">Current level</label>
            <select id="level" name="level" value={form.level} onChange={updateField} required>
              <option value="" disabled>Select level</option>
              {levels.map((level) => <option key={level} value={level}>{level} level</option>)}
            </select>
          </div>
        </div>
        <label htmlFor="password">Password</label>
        <PasswordInput
          id="password"
          name="password"
          value={form.password}
          onChange={updateField}
          placeholder="At least 10 characters"
          autoComplete="new-password"
          minLength={10}
          required
        />
        <p className="password-hint">Use at least 10 characters, including uppercase, lowercase, and a number.</p>
        <label htmlFor="confirmPassword">Confirm password</label>
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          value={form.confirmPassword}
          onChange={updateField}
          placeholder="Enter your password again"
          autoComplete="new-password"
          required
        />
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="primary-btn" type="submit">Create student account</button>
      </form>
      <p className="auth-switch">Already registered? <Link to="/login/student">Sign in</Link></p>
    </AuthShell>
  );
}
