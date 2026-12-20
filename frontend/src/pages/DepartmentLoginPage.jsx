import RoleLoginForm from "../components/RoleLoginForm";

export default function DepartmentLoginPage() {
  return (
    <RoleLoginForm
      role="department"
      roleTitle="Department"
      eyebrow="DEPARTMENT WORKSPACE"
      title="Department sign in"
      description="Use your staff ID to review and verify documents submitted by students in your department."
    />
  );
}
