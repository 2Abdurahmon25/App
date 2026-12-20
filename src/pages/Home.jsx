import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import CourseCatalog from "../components/CourseCatalog.jsx";
import usePreferences from "../context/usePreferences.js";
import "./Home.css";

function Home() {
  const { t } = usePreferences();
  return (
    <div className="home-page">
      <Navbar />
      <main>
        <section className="home-hero">
          <div className="home-hero-inner">
            <div className="home-hero-copy">
              <h1>{t("home.hero")}</h1>
              <div className="home-hero-actions">
                <Link className="btn btn-primary" to="/create-account">
                  {t("home.createAccount")}
                </Link>
                <Link className="btn btn-secondary" to="#courses">
                  {t("home.viewCourses")}
                </Link>
              </div>
            </div>

            <div className="home-visual">
              <div className="home-learning-card">
                <div className="home-card-top-bar" aria-hidden="true" />
                <div className="home-card-heading">
                  <div>
                    <p className="home-card-label">{t("home.workspace")}</p>
                    <h2>{t("home.slogan")}</h2>
                  </div>
                  <span className="home-card-badge">{t("home.free")}</span>
                </div>

                <img
                  className="home-learning-image"
                  src="https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=1000&q=85"
                  alt=""
                />

                <div className="home-next-lesson">
                  <div>
                    <strong>{t("home.chooseCourse")}</strong>
                    <small>{t("home.exploreCourses")}</small>
                  </div>
                  <Link className="home-lesson-link" to="/courses">
                    {t("home.choose")}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        

        

        <CourseCatalog />

        <section className="home-about" id="about">
          <div className="home-about-inner">
            <div className="home-about-copy">
              <h2>{t("home.aboutTitle")}</h2>
              <p>
                {t("home.aboutText")}
              </p>
              <Link className="btn home-about-btn" to="/create-account">
                {t("home.createProfile")}
              </Link>
            </div>

            <div className="home-about-pillars">
              <div className="home-pillar">
                <strong>{t("home.skills")}</strong>
                <span>{t("home.skillsText")}</span>
              </div>
              <div className="home-pillar">
                <strong>{t("home.uzbek")}</strong>
                <span>{t("home.uzbekText")}</span>
              </div>
              <div className="home-pillar">
                <strong>{t("home.startFree")}</strong>
                <span>{t("home.startFreeText")}</span>
              </div>
            </div>
          </div>
        </section>

        <section className="home-final-cta" id="contact">
          <div className="home-final-cta-inner">
            <h2>{t("home.finalTitle")}</h2>
            <p>{t("home.finalText")}</p>
            <Link className="btn btn-primary" to="/create-account">
              {t("nav.getStarted")}
            </Link>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <div className="home-footer-inner">
          <Link className="navbar-logo" to="/">
            EduFlow<span className="navbar-logo-dot" aria-hidden="true">.</span>
          </Link>
          <nav className="home-footer-links" aria-label="Footer navigatsiyasi">
            <Link to="/courses">{t("nav.courses")}</Link>
            <Link to="/#about">{t("nav.about")}</Link>
            <Link to="/#contact">{t("nav.contact")}</Link>
            <Link to="/login">{t("nav.login")}</Link>
            <Link to="/create-account">{t("nav.register")}</Link>
          </nav>
          <span>© {new Date().getFullYear()} EduFlow</span>
        </div>
      </footer>
    </div>
  );
}

export default Home;
