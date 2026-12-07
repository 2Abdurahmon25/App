import Navbar from "../components/Navbar";
import CourseCatalog from "../components/CourseCatalog.jsx";
import "./Home.css";

function Home() {
  return (
    <div className="home-page">
      <Navbar />
      <main>
        <section className="home-hero">
          <div className="home-hero-copy">
            <p className="home-kicker">HAR KUNI YANGI NARSA O‘RGANING</p>
            <h1>
              O‘rganishni
              <br />
              <span>hayotingizning bir qismiga aylantiring.</span>
            </h1>
            <p className="home-hero-description">
              Foydali ko‘nikmalarni egallang, yangi g‘oyalarni kashf eting va
              jadvalingizga mos ta’lim bilan maqsadlaringiz sari intiling.
            </p>
            <div className="home-hero-actions">
              <a className="btn btn-primary" href="/create-account">
                O‘rganishni boshlash
              </a>
              <a className="home-text-link" href="#courses">
                Ta’lim yo‘nalishlarini ko‘rish <span aria-hidden="true">→</span>
              </a>
            </div>
            <p className="home-note">
              Keyingi qadamingiz bitta darsdan boshlanadi.
            </p>
          </div>

          <div
            className="home-visual"
            role="img"
            aria-label="Ta’lim boshqaruv panelingiz namunasi"
          >
            <div className="home-orbit home-orbit-one" />
            <div className="home-orbit home-orbit-two" />
            <div className="home-learning-card">
              <div className="home-card-heading">
                <div>
                  <p className="home-card-label">SIZNING TA’LIM MAKONINGIZ</p>
                  <h2>Natijalaringiz — bir nigohda.</h2>
                </div>
                <span className="home-card-mark" aria-hidden="true">
                  E
                </span>
              </div>
              <div className="home-progress">
                <div className="home-progress-label">
                  <span>Bu hafta</span>
                  <strong>Shu zaylda davom eting</strong>
                </div>
                <div className="home-progress-bars" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <div className="home-weekdays" aria-hidden="true">
                  <span>Du</span>
                  <span>Se</span>
                  <span>Cho</span>
                  <span>Pa</span>
                  <span>Ju</span>
                  <span>Sha</span>
                  <span>Ya</span>
                </div>
              </div>
              <div className="home-next-lesson">
                <span className="home-lesson-icon" aria-hidden="true">
                  01
                </span>
                <span>
                  <strong>Har safar bir qadam</strong>
                  <small>Ta’lim yo‘lingiz shu yerdan boshlanadi</small>
                </span>
                <span className="home-lesson-arrow" aria-hidden="true">
                  →
                </span>
              </div>
            </div>
            <div className="home-floating-note">
              <span aria-hidden="true">+</span>
              Rivojlanish uchun imkon yarating
            </div>
          </div>
        </section>

        <section className="home-benefits" aria-label="Ta’limning afzalliklari">
          <p>Sizga mos ta’lim</p>
          <div>
            <span>Qulay va moslashuvchan</span>
            <span>Keyingi qadamlar aniq</span>
            <span>Natijalaringiz ko‘z oldingizda</span>
          </div>
        </section>

        <CourseCatalog />

        <section className="home-about" id="about">
          <div className="home-about-inner">
            <p className="home-kicker">KICHIK QADAMLAR KATTA NATIJA BERADI</p>
            <h2>
              Maqsadlaringiz.
              <br />
              O‘z sur’atingiz.
              <br />
              <span>O‘zingizga mos rivojlanish.</span>
            </h2>
            <p>
              Edu — qiziquvchanligingizni rivojlantirish uchun qulay maskan.
              Siz uchun muhim yo‘nalishni tanlang, kichik qadam tashlang va
              tayyor bo‘lganingizda yana davom eting.
            </p>
            <a className="btn btn-primary" href="/create-account">
              Hisob yarating
            </a>
          </div>
          <div className="home-about-decoration" aria-hidden="true">
            <span>doimo</span>
            <strong>rivojlaning</strong>
          </div>
        </section>

        <section className="home-final-cta" id="contact">
          <p className="home-kicker">QACHON TAYYOR BO‘LSANGIZ, BOSHLAYMIZ</p>
          <h2>Qiziquvchanlik sizni yuksaklarga olib chiqadi.</h2>
          <p>Yo‘nalish tanlang va bugunni yangi boshlanishga aylantiring.</p>
          <a className="btn btn-primary" href="/create-account">
            Boshlash
          </a>
        </section>
      </main>
      <footer className="home-footer">
        <a className="navbar-logo" href="/">
          edu<span>.</span>
        </a>
        <p>O‘rganishni hayotingizning bir qismiga aylantiring.</p>
        <span>© {new Date().getFullYear()} Edu</span>
      </footer>
    </div>
  );
}

export default Home;