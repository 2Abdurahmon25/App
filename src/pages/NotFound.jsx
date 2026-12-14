import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import usePreferences from "../context/usePreferences.js";
import "./NotFound.css";

export default function NotFound() {
  const { t } = usePreferences();

  return (
    <div className="not-found-page">
      <Navbar />
      <main className="not-found-main">
        <section className="not-found-card" aria-labelledby="not-found-title">
          <span className="not-found-code" aria-hidden="true">404</span>
          <h1 id="not-found-title">{t("notFound.title")}</h1>
          <p>{t("notFound.message")}</p>
          <div className="not-found-actions">
            <Link className="btn btn-primary" to="/">
              {t("notFound.backHome")}
            </Link>
            <Link className="btn btn-secondary" to="/courses">
              {t("notFound.backCourses")}
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
