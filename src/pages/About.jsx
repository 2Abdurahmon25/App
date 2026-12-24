import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import usePreferences from "../context/usePreferences.js";
import "./InfoPages.css";

export default function About() {
  const { t } = usePreferences();

  return (
    <div className="info-page">
      <Navbar />
      <main className="info-main">
        <header className="info-hero">
          <p className="info-eyebrow">{t("nav.about")}</p>
          <h1>Academia bilan o‘rganishni odatga aylantiring</h1>
          <p className="info-lead">
            Academia — tillar, dasturlash, shaxmat va mantiqiy fanlarni qisqa, amaliy mashg‘ulotlar orqali
            o‘rgatadigan interaktiv ta’lim platformasi.
          </p>
        </header>

        <section className="info-grid" aria-label="Academia afzalliklari">
          <article className="info-card">
            <h2>Amaliy yondashuv</h2>
            <p>
              Har bir dars nazariya bilan cheklanib qolmaydi: interaktiv testlar, kod muharriri va
              shaxmat taxtasi orqali bilimingizni darhol sinab ko‘rasiz.
            </p>
          </article>
          <article className="info-card">
            <h2>Jonlar va Oltin tizimi</h2>
            <p>
              To‘g‘ri javoblar uchun Oltin to‘plang, reytingda yuqoriga ko‘tariling va do‘kondan
              profilingiz uchun maxsus bezaklarni oching.
            </p>
          </article>
          <article className="info-card">
            <h2>O‘qituvchilar va o‘quvchilar uchun</h2>
            <p>
              O‘qituvchilar o‘z kurslarini yaratishi, o‘quvchilar natijalarini kuzatishi va
              sertifikatlar taqdim etishi mumkin.
            </p>
          </article>
        </section>

        <section className="info-cta-band">
          <div>
            <h2>O‘rganishni boshlashga tayyormisiz?</h2>
            <p>Barcha kurslarni ko‘rib chiqing yoki bepul hisob yarating.</p>
          </div>
          <div className="info-cta-actions">
            <Link className="btn btn-primary" to="/courses">
              {t("nav.courses")}
            </Link>
            <Link className="btn btn-secondary" to="/create-account">
              {t("nav.getStarted")}
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
