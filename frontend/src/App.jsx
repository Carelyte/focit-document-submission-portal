import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import PortalDashboard from "./PortalDashboard";
import LandingPage from "./pages/LandingPage";
import StudentLoginPage from "./pages/StudentLoginPage";
import DepartmentLoginPage from "./pages/DepartmentLoginPage";
import FacultyAdminLoginPage from "./pages/FacultyAdminLoginPage";
import StudentRegistrationPage from "./pages/StudentRegistrationPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login/student" element={<StudentLoginPage />} />
        <Route path="/login/department" element={<DepartmentLoginPage />} />
        <Route path="/login/faculty" element={<FacultyAdminLoginPage />} />
        <Route path="/register" element={<StudentRegistrationPage />} />
        <Route path="/portal" element={<PortalRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

function PortalRoute() {
  const navigate = useNavigate();
  const token = localStorage.getItem("focit_token");
  if (!token) return <Navigate to="/" replace />;
  return <PortalDashboard token={token} onLogout={() => navigate("/", { replace: true })} />;
}
