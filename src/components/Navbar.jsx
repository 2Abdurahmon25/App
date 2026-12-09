import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import useAuth from "../context/useAuth.js";
import "./Navbar.css";

function Navbar() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const isDashboard = location.pathname === "/dashboard";
  const canManageCourses = user?.role === "teacher" || user?.role === "admin";

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link
          className="navbar-logo"
          to="/"
          aria-label="Edu bosh sahifasi"
          onClick={closeMenu}
        >
          edu<span className="navbar-logo-dot" aria-hidden="true">.</span>
        </Link>

        <nav className="navbar-links" aria-label="Asosiy navigatsiya">
          <Link to="/" className={location.pathname === "/" ? "is-active" : ""}>
            Bosh sahifa
          </Link>
          <Link to="/courses">Kurslar</Link>
          {canManageCourses && <Link to="/manage/courses">Kurslarni boshqarish</Link>}
          <a href="/#about">Biz haqimizda</a>
          <a href="/#contact">Aloqa</a>
        </nav>

        <div className="navbar-actions">
          {!isLoading && user ? (
            <Link
              to="/dashboard"
              className={`navbar-user-pill ${isDashboard ? "is-active" : ""}`}
            >
              <span className="navbar-user-avatar" aria-hidden="true">
                {user.name?.charAt(0)?.toUpperCase() || "E"}
              </span>
              <span>Kabinet</span>
            </Link>
          ) : (
            <>
              <Link to="/login" className="login-link">
                Kirish
              </Link>
              <Link className="btn btn-primary navbar-cta" to="/create-account">
                Boshlash
              </Link>
            </>
          )}

          <button
            type="button"
            className="navbar-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? "Menyuni yopish" : "Menyuni ochish"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span aria-hidden="true">{menuOpen ? "✕" : "☰"}</span>
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav"
          className="navbar-mobile"
          aria-label="Mobil navigatsiya"
        >
          <Link to="/" onClick={closeMenu}>
            Bosh sahifa
          </Link>
          <Link to="/courses" onClick={closeMenu}>
            Kurslar
          </Link>
          {canManageCourses && (
            <Link to="/manage/courses" onClick={closeMenu}>
              Kurslarni boshqarish
            </Link>
          )}
          <a href="/#about" onClick={closeMenu}>
            Biz haqimizda
          </a>
          <a href="/#contact" onClick={closeMenu}>
            Aloqa
          </a>
          <div className="navbar-mobile-divider" />
          {!isLoading && user ? (
            <Link to="/dashboard" onClick={closeMenu}>
              Mening kabinetim ({user.name})
            </Link>
          ) : (
            <>
              <Link to="/login" onClick={closeMenu}>
                Kirish
              </Link>
              <Link
                className="btn btn-primary navbar-mobile-cta"
                to="/create-account"
                onClick={closeMenu}
              >
                Boshlash
              </Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
}

export default Navbar;
