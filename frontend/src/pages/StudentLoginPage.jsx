import RoleLoginForm from "../components/RoleLoginForm";

export default function StudentLoginPage() {
  return (
    <RoleLoginForm
      role="student"
      roleTitle="Student"
      eyebrow="STUDENT SERVICES"
      title="Student sign in"
      description="Sign in with your matric number and password to manage your clearance documents."
    />
  );
}
