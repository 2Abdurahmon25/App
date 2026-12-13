import { Outlet } from "react-router-dom";
import AuthCourseShowcase from "./AuthCourseShowcase.jsx";
import "./AuthLayout.css";

export default function AuthLayout() {
  return (
    <div className="auth-layout">
      <AuthCourseShowcase />
      <main className="auth-layout-content">
        <Outlet />
      </main>
    </div>
  );
}
