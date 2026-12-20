import { Link } from "react-router-dom";
import { PortalIcon } from "./PortalIcon";

export default function AuthShell({ children, eyebrow, title, description, backTo = "/", backLabel = "Back" }) {
  return (
    <main className="auth-page">
      <header className="auth-brand">
        <img className="brand-logo" src="/nacos-lasu-logo.png" alt="NACOS LASU logo" />
        <div>
          <strong>FOCIT Portal</strong>
          <span>Faculty of Computing &amp; Information Technology</span>
        </div>
      </header>
      <section className="auth-card">
        <Link className="auth-back-link" to={backTo}><PortalIcon name="arrow-left" />{backLabel}</Link>
        <div className="auth-icon"><img src="/nacos-lasu-logo.png" alt="" /></div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p className="auth-intro">{description}</p>
        {children}
      </section>
      <footer className="auth-footer">LASU · Faculty of Computing &amp; Information Technology</footer>
    </main>
  );
}
