import { useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import CourseCatalog from "../components/CourseCatalog.jsx";
import "./Home.css";

const weeklySchedule = [
  { day: "Du", label: "Dushanba", minutes: 35, height: 48 },
  { day: "Se", label: "Seshanba", minutes: 50, height: 68 },
  { day: "Cho", label: "Chorshanba", minutes: 40, height: 54 },
  { day: "Pa", label: "Payshanba", minutes: 65, height: 86 },
  { day: "Ju", label: "Juma", minutes: 55, height: 72 },
  { day: "Sha", label: "Shanba", minutes: 75, height: 96 },
  { day: "Ya", label: "Yakshanba", minutes: 30, height: 40 },
];

function Home() {
  const [activeDay, setActiveDay] = useState(5);
  const selectedDay = weeklySchedule[activeDay];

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
                    <h2>Natijalaringiz — bir nigohda</h2>
                  </div>
                  <span className="home-card-badge">Faol</span>
                </div>

                <div className="home-progress">
                  <div className="home-progress-label">
                    <span>{selectedDay.label}</span>
                    <strong>{selectedDay.minutes} daqiqa mashg‘ulot</strong>
                  </div>
                  <div
                    className="home-progress-bars"
                    role="group"
                    aria-label="Haftalik o‘qish jadvali"
                  >
                    {weeklySchedule.map((item, index) => (
                      <button
                        key={item.day}
                        type="button"
                        className={`home-bar-btn ${index === activeDay ? "is-selected" : ""}`}
                        onClick={() => setActiveDay(index)}
                        aria-label={`${item.label}: ${item.minutes} daqiqa`}
                        aria-pressed={index === activeDay}
                      >
                        <span
                          className="home-bar-fill"
                          style={{ height: `${item.height}%` }}
                        />
                        <span className="home-bar-day">{item.day}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="home-next-lesson">
                  <div>
                    <strong>Har safar bir qadam</strong>
                    <small>Ta’lim yo‘lingiz shu yerdan boshlanadi</small>
                  </div>
                  <a className="home-lesson-link" href="#courses">
                    Tanlash
                  </a>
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
          <p>O‘rganishni hayotingizning bir qismiga aylantiring.</p>
          <span>© {new Date().getFullYear()} Edu</span>
        </div>
      </footer>
    </div>
  );
}

export default Home;
