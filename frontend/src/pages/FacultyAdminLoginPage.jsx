import RoleLoginForm from "../components/RoleLoginForm";

export default function FacultyAdminLoginPage() {
  return (
    <RoleLoginForm
      role="faculty"
      roleTitle="Faculty admin"
      eyebrow="FACULTY WORKSPACE"
      title="Faculty admin sign in"
      description="Use your faculty staff ID to oversee document review and final clearance approvals."
    />
  );
}
