import { Link } from "react-router-dom";
import { PortalIcon } from "../components/PortalIcon";

const accessOptions = [
  {
    role: "Student",
    description: "Submit your clearance documents and follow each review from your personal dashboard.",
    icon: "student",
    path: "/login/student",
    action: "Student sign in"
  },
  {
    role: "Department",
    description: "Review student submissions for your department and request corrections when needed.",
    icon: "department",
    path: "/login/department",
    action: "Department sign in"
  },
  {
    role: "Faculty admin",
    description: "Oversee faculty-wide document verification and final approval.",
    icon: "faculty",
    path: "/login/faculty",
    action: "Faculty admin sign in"
  }
];

export default function LandingPage() {
  return (
    <main className="landing-page">
      <header className="landing-header">
        <Link className="landing-brand" to="/" aria-label="FOCIT Portal home">
          <img src="/nacos-lasu-logo.png" alt="" />
          <span><strong>FOCIT Portal</strong><small>LASU · Faculty of Computing &amp; Information Technology</small></span>
        </Link>
        <div className="landing-header-actions">
          <span className="landing-session"><PortalIcon name="school" /> Student document services</span>
        </div>
      </header>

      <section className="landing-hero">
        <div className="landing-copy">
          <span className="landing-kicker"><PortalIcon name="school" /> LAGOS STATE UNIVERSITY</span>
          <h1>Your documents.<br /><span>Your next step.</span></h1>
          <p>One place to submit, verify, and track your faculty clearance documents throughout your academic journey.</p>
          <div className="landing-trust"><PortalIcon name="shield" /><span>Private student accounts</span><i /><span>Clear review progress</span></div>
        </div>
        <div className="landing-emblem" aria-hidden="true">
          <div className="emblem-ring"><img src="/nacos-lasu-logo.png" alt="" /></div>
          <div className="emblem-caption"><span>LEARN</span><i /><span>VERIFY</span><i /><span>PROGRESS</span></div>
        </div>
      </section>

      <section className="preview-section" aria-labelledby="preview-heading">
        <div className="preview-intro">
          <span className="eyebrow">A CLEARER CAMPUS EXPERIENCE</span>
          <h2 id="preview-heading">Everything for clearance, in one place.</h2>
          <p>Students can follow their checklist while reviewers keep each submission moving.</p>
        </div>
        <div className="preview-grid">
          <figure className="preview-card">
            <img src="/screenshots/student-dashboard-preview.svg" alt="Illustrative student portal screen showing a document checklist and clearance progress" />
            <figcaption><span>STUDENT PORTAL</span><strong>Know what’s submitted and what’s next.</strong></figcaption>
          </figure>
          <figure className="preview-card">
            <img src="/screenshots/review-queue-preview.svg" alt="Illustrative staff review screen showing student document submissions and review actions" />
            <figcaption><span>STAFF REVIEW</span><strong>Review student documents with clarity.</strong></figcaption>
          </figure>
        </div>
        <p className="preview-disclaimer">Screen previews use sample information.</p>
      </section>

      <section className="access-section" aria-labelledby="access-heading">
        <div className="access-heading">
          <div><span className="eyebrow">PORTAL ACCESS</span><h2 id="access-heading">Choose your campus portal</h2></div>
          <p>Sign in with the account provided for your role.</p>
        </div>
        <div className="access-grid">
          {accessOptions.map((option) => (
            <Link className={`access-card access-${option.icon}`} to={option.path} key={option.role}>
              <span className="access-icon"><PortalIcon name={option.icon} /></span>
              <span className="access-card-copy"><strong>{option.role}</strong><span>{option.description}</span></span>
              <span className="access-action">{option.action}<PortalIcon name="arrow" /></span>
            </Link>
          ))}
        </div>
      </section>

      <footer className="landing-footer">
        <span>FOCIT · LAGOS STATE UNIVERSITY</span>
        <span>Student services · Secure document review</span>
      </footer>
    </main>
  );
}
