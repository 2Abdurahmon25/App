import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import CourseCatalog from "../components/CourseCatalog.jsx";
import useAuth from "../context/useAuth.js";
import "./Home.css";

const steps = [
  {
    number: "01",
    title: "Kursni tanlang",
    text: "Katalogdan yo‘nalishni toping, tavsif, daraja va o‘quv reja bilan tanishing.",
  },
  {
    number: "02",
    title: "Bepul yoziling",
    text: "Hisob yarating yoki tizimga kiring va kursga bir bosishda yoziling.",
  },
  {
    number: "03",
    title: "Darsma-dars o‘rganing",
    text: "Har bir darsni o‘qing, tugatilgan deb belgilang va jarayoningizni kuzatib boring.",
  },
];

const benefits = [
  {
    title: "Aniq tuzilgan o‘quv reja",
    text: "Kurslar bo‘lim va darslarga ajratilgan. Har bir qadam oldingisiga tayanadi.",
  },
  {
    title: "Jarayon saqlanadi",
    text: "Qaysi darsni tugatganingiz va qayerda to‘xtaganingiz hisobingizda saqlanadi.",
  },
  {
    title: "To‘liq bepul ta’lim",
    text: "EduFlow’da kurslar va yozilishlar bepul. Yashirin to‘lovlar yo‘q.",
  },
];

const faqs = [
  {
    question: "EduFlow’dan foydalanish pullikmi?",
    answer:
      "Yo‘q. Barcha kurslar va kursga yozilish bepul. Platformada to‘lov tizimi mavjud emas.",
  },
  {
    question: "Kursni qanday boshlayman?",
    answer:
      "Kurs sahifasini ochib, “Kursga bepul yozilish” tugmasini bosing. So‘ngra o‘quv rejadan birinchi darsni tanlang.",
  },
  {
    question: "O‘qish jarayonim saqlanadimi?",
    answer:
      "Ha. Tugatgan darslaringiz va oxirgi ochgan darsingiz hisobingizga bog‘lanadi. Kabinetdan davom ettirishingiz mumkin.",
  },
  {
    question: "O‘qituvchi bo‘lib kurs qo‘sha olamanmi?",
    answer:
      "Ha. O‘qituvchi hisobi bilan tizimga kirib, kurs yaratishingiz, tavsif va o‘quv rejani boshqarishingiz mumkin.",
  },
];

function Home() {
  const { user, isLoading } = useAuth();
  const primaryHref = user ? "/dashboard" : "/create-account";
  const primaryLabel = user ? "Kabinetga o‘tish" : "Bepul boshlash";

  return (
    <div className="home-page">
      <Navbar />
      <main>
        <section className="home-hero">
          <div className="home-hero-inner">
            <div className="home-hero-copy">
              <p className="eyebrow">Bepul ta’lim platformasi</p>
              <h1>
                Bilimni kichik qadamlar bilan <em>egallang.</em>
              </h1>
              <p className="home-hero-description">
                EduFlow — tuzilgan kurslar, aniq o‘quv reja va saqlanadigan
                jarayon. O‘zingizga mos yo‘nalishni tanlang va bitta darsdan
                boshlang.
              </p>
              <div className="home-hero-actions">
                <a className="btn btn-primary" href="#courses">
                  Kurslarni ko‘rish
                </a>
                <Link className="btn btn-secondary" to={primaryHref}>
                  {isLoading ? "Hisob tekshirilmoqda…" : primaryLabel}
                </Link>
              </div>
              <p className="home-note">
                Barcha kurslar bepul · Elektron pochta bilan tasdiqlangan hisob
              </p>
            </div>

            <div className="home-visual" aria-label="Dars interfeysi namunasi">
              <div className="home-learning-card">
                <div className="home-preview-head">
                  <div>
                    <p className="home-card-label">Interfeys namunasi</p>
                    <h2>Dars ko‘rinishi</h2>
                  </div>
                  <span className="badge badge-warm">Bepul</span>
                </div>

                <div className="home-preview">
                  <div className="home-preview-sidebar" aria-hidden="true">
                    <span className="home-preview-sidebar-title">O‘quv reja</span>
                    <div className="home-preview-module">1-modul · Kirish</div>
                    <div className="home-preview-lesson is-active">
                      <span className="home-preview-dot" />
                      01 · Kurs bilan tanishuv
                    </div>
                    <div className="home-preview-lesson">
                      <span className="home-preview-dot" />
                      02 · Muhitni sozlash
                    </div>
                    <div className="home-preview-module">2-modul · Amaliyot</div>
                    <div className="home-preview-lesson">
                      <span className="home-preview-dot" />
                      03 · Birinchi mashq
                    </div>
                  </div>

                  <div className="home-preview-content" aria-hidden="true">
                    <span className="home-preview-kicker">01-dars</span>
                    <strong>Kurs bilan tanishuv</strong>
                    <div className="home-preview-line" />
                    <div className="home-preview-line" />
                    <div className="home-preview-line short" />
                    <div className="home-preview-player">
                      <span className="home-preview-play" />
                      <span>Dars matni va amaliy topshiriq</span>
                    </div>
                    <span className="home-preview-complete">
                      Darsni tugatilgan deb belgilash
                    </span>
                  </div>
                </div>

                <div className="home-preview-footer">
                  <div>
                    <strong>Tugatilgan darslar saqlanadi</strong>
                    <small>Keyingi safar qayerda to‘xtaganingizdan davom etasiz.</small>
                  </div>
                  <span className="home-preview-progress" aria-hidden="true">
                    <span />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="home-benefits" aria-label="Platforma afzalliklari">
          <div className="home-benefits-inner">
            {benefits.map((benefit) => (
              <div className="home-benefit-item" key={benefit.title}>
                <h3>{benefit.title}</h3>
                <p>{benefit.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="home-how" id="how-it-works" aria-labelledby="how-title">
          <div className="home-how-inner">
            <div className="home-section-copy">
              <p className="eyebrow">Qanday ishlaydi</p>
              <h2 id="how-title">Uch qadamda o‘qishni boshlang</h2>
              <p>
                Ro‘yxatdan o‘tishdan birinchi tugatilgan darsgacha — ortiqcha
                bosqichlarsiz.
              </p>
            </div>
            <ol className="home-steps">
              {steps.map((step) => (
                <li className="home-step" key={step.number}>
                  <span className="home-step-number">{step.number}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <CourseCatalog />

        <section className="home-about" id="about">
          <div className="home-about-inner">
            <div className="home-about-copy">
              <p className="eyebrow home-eyebrow-light">Platforma haqida</p>
              <h2>O‘rganish uchun sokin va tartibli muhit.</h2>
              <p>
                EduFlow ortiqcha shovqinsiz ta’lim tajribasini yaratadi. Har bir
                kurs aniq maqsad, tushunarli tuzilma va o‘z sur’atingizda
                o‘rganish imkoniyatiga ega.
              </p>
              <Link className="btn home-about-btn" to={primaryHref}>
                {primaryLabel}
              </Link>
            </div>

            <div className="home-about-pillars">
              <div className="home-pillar">
                <strong>Amaliy yo‘naltirilgan</strong>
                <span>Nazariya bilan birga bajariladigan mashqlar.</span>
              </div>
              <div className="home-pillar">
                <strong>O‘zbek tilida</strong>
                <span>Tushunarli atamalar va ravon o‘quv materiallari.</span>
              </div>
              <div className="home-pillar">
                <strong>O‘z sur’atingizda</strong>
                <span>Darslarni istalgan vaqtda davom ettiring.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="home-faq" aria-labelledby="faq-title">
          <div className="home-faq-inner">
            <div className="home-section-copy">
              <p className="eyebrow">Savollar</p>
              <h2 id="faq-title">Ko‘p so‘raladigan savollar</h2>
              <p>
                Javobini topa olmadingizmi?{" "}
                <Link className="inline-link" to="/login">
                  Hisobingizga kiring
                </Link>{" "}
                va kurs sahifasida o‘qituvchi ma’lumotlarini ko‘ring.
              </p>
            </div>
            <div className="home-faq-list">
              {faqs.map((faq) => (
                <details className="home-faq-item" key={faq.question}>
                  <summary>{faq.question}</summary>
                  <p>{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="home-final-cta" id="contact">
          <div className="home-final-cta-inner">
            <p className="eyebrow">Boshlash vaqti</p>
            <h2>Bugungi bitta dars — ertangi yangi ko‘nikma.</h2>
            <p>Kursni tanlang, bepul yoziling va o‘z sur’atingizda davom eting.</p>
            <div className="home-final-actions">
              <a className="btn btn-primary" href="#courses">
                Kurslarni ko‘rish
              </a>
              <Link className="btn btn-secondary" to={primaryHref}>
                {primaryLabel}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <div className="home-footer-inner">
          <div className="home-footer-brand">
            <Link className="navbar-logo" to="/">
              eduflow<span className="navbar-logo-dot" aria-hidden="true">.</span>
            </Link>
            <p>
              Tuzilgan kurslar va saqlanadigan jarayon bilan o‘rganish.
            </p>
          </div>

          <nav className="home-footer-column" aria-label="Platforma">
            <h3>Platforma</h3>
            <a href="#courses">Kurslar</a>
            <a href="#how-it-works">Qanday ishlaydi</a>
            <a href="#about">Biz haqimizda</a>
            <a href="#faq-title">Savollar</a>
          </nav>

          <nav className="home-footer-column" aria-label="Hisob">
            <h3>Hisob</h3>
            <Link to="/login">Kirish</Link>
            <Link to="/create-account">Ro‘yxatdan o‘tish</Link>
            <Link to="/forgot-password">Parolni tiklash</Link>
            <Link to="/dashboard">Kabinet</Link>
          </nav>

          <div className="home-footer-column">
            <h3>EduFlow</h3>
            <p>Bepul o‘quv platformasi.</p>
            <span>© {new Date().getFullYear()} EduFlow</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default Home;
