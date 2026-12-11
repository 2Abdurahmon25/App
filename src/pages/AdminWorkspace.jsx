import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import "./CourseManagement.css";

export default function AdminWorkspace() {
  return (
    <div className="course-management-page">
      <Navbar />
      <main className="course-management-main">
        <header className="course-management-heading">
          <div>
            <span className="course-management-eyebrow">ADMIN WORKSPACE</span>
            <h1>Boshqaruv ish maydoni</h1>
            <p>Kurslarni ko‘rish va boshqarish uchun administrator ish joyi.</p>
          </div>
          <div className="course-management-heading-actions">
            <Link to="/manage/courses">Kurslarni boshqarish <span aria-hidden="true">→</span></Link>
          </div>
        </header>
      </main>
    </div>
  );
}
