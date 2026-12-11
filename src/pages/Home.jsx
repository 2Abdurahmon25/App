import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import CourseCatalog from "../components/CourseCatalog.jsx";
import { getPlatformStats } from "../api/courses.js";
import "./Home.css";

function Home() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getPlatformStats(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setStats(data);
        }
      })
      .catch(() => {
        // Leave stats null if unavailable
      });
    return () => controller.abort();
  }, []);
  return (
    <div className="home-page">
      <Navbar />
      <main>
        <section className="home-hero">
          <div className="home-hero-inner">
            <div className="home-hero-copy">
              <h1>O‘rganishni hayotingizning bir qismiga aylantiring.</h1>
              <p className="home-hero-description">
                Foydali ko‘nikmalarni egallang, yangi g‘oyalarni kashf eting va
                o‘z jadvalingizga mos ta’lim bilan maqsadlaringiz sari intiling.
              </p>
              <div className="home-hero-actions">
                <Link className="btn btn-primary" to="/create-account">
                  O‘rganishni boshlash
                </Link>
                <a className="btn btn-secondary" href="#courses">
                  Kurslarni ko‘rish
                </a>
              </div>
              <p className="home-note">
                Keyingi qadamingiz bitta darsdan boshlanadi.
              </p>
            </div>

            <div className="home-visual">
              <div className="home-learning-card">
                <div className="home-card-top-bar" aria-hidden="true" />
                <div className="home-card-heading">
                  <div>
                    <p className="home-card-label">Sizning ta’lim makoningiz</p>
                    <h2>Har bir maqsad o‘rganishdan boshlanadi</h2>
                  </div>
                  <span className="home-card-badge">Bepul</span>
                </div>

                <img
                  className="home-learning-image"
                  src="https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=1000&q=85"
                  alt=""
                />

                <div className="home-next-lesson">
                  <div>
                    <strong>O‘zingizga mos kursni tanlang</strong>
                    <small>Yo‘nalishlarni ko‘rib, o‘qishni boshlang</small>
                  </div>
                  <Link className="home-lesson-link" to="/courses">
                    Tanlash
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="home-benefits" aria-label="Ta’limning afzalliklari">
          <div className="home-benefits-inner">
            <div className="home-benefit-item">
              <h3>Qulay va moslashuvchan</h3>
              <p>O‘zingizga ma’qul vaqt va sur’atda o‘rganing.</p>
            </div>
            <div className="home-benefit-item">
              <h3>Keyingi qadamlar aniq</h3>
              <p>Har bir kursda tartibli va tushunarli yo‘nalish.</p>
            </div>
            <div className="home-benefit-item">
              <h3>Natijalaringiz ko‘z oldingizda</h3>
              <p>Yozilgan kurslaringiz shaxsiy kabinetingizda jamlanadi.</p>
            </div>
          </div>
        </section>

        {stats && (
          <section className="home-stats" aria-label="Platforma statistikasi">
            <div className="home-stats-inner">
              <div className="home-stat-item">
                <strong>{stats.totalCourses}</strong>
                <span>Faol kurslar</span>
              </div>
              <div className="home-stat-item">
                <strong>{stats.totalStudents}</strong>
                <span>Talabalar</span>
              </div>
              <div className="home-stat-item">
                <strong>{stats.totalInstructors}</strong>
                <span>O‘qituvchilar</span>
              </div>
              <div className="home-stat-item">
                <strong>{stats.totalEnrollments}</strong>
                <span>Kursga yozilishlar</span>
              </div>
            </div>
          </section>
        )}

        <CourseCatalog />

        <section className="home-about" id="about">
          <div className="home-about-inner">
            <div className="home-about-copy">
              <h2>Maqsadlaringiz. O‘z sur’atingiz. O‘zingizga mos rivojlanish.</h2>
              <p>
                Edu — qiziquvchanligingizni rivojlantirish uchun sokin va tartibli
                maskan. Siz uchun muhim yo‘nalishni tanlang, kichik qadam
                tashlang va tayyor bo‘lganingizda yana davom eting.
              </p>
              <Link className="btn home-about-btn" to="/create-account">
                Hisob yarating
              </Link>
            </div>

            <div className="home-about-pillars">
              <div className="home-pillar">
                <strong>Amaliy ko‘nikmalar</strong>
                <span>Kundalik ish va ijodda qo‘llash mumkin bo‘lgan bilimlar.</span>
              </div>
              <div className="home-pillar">
                <strong>O‘zbek tilida</strong>
                <span>Tushunarli atamalar va ravon o‘quv materiallari.</span>
              </div>
              <div className="home-pillar">
                <strong>Bepul boshlash</strong>
                <span>Kurslarga yozilib, o‘qishni darhol boshlang.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="home-final-cta" id="contact">
          <div className="home-final-cta-inner">
            <h2>Qiziquvchanlik sizni yuksaklarga olib chiqadi.</h2>
            <p>Yo‘nalish tanlang va bugunni yangi boshlanishga aylantiring.</p>
            <Link className="btn btn-primary" to="/create-account">
              Boshlash
            </Link>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <div className="home-footer-inner">
          <Link className="navbar-logo" to="/">
            edu<span className="navbar-logo-dot" aria-hidden="true">.</span>
          </Link>
          <nav className="home-footer-links" aria-label="Footer navigatsiyasi">
            <Link to="/courses">Kurslar</Link>
            <a href="/#about">Biz haqimizda</a>
            <a href="/#contact">Aloqa</a>
            <Link to="/login">Kirish</Link>
            <Link to="/create-account">Ro‘yxatdan o‘tish</Link>
          </nav>
          <span>© {new Date().getFullYear()} EduFlow</span>
        </div>
      </footer>
    </div>
  );
}

export default Home;
