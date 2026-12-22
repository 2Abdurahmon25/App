import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import usePreferences from "../context/usePreferences.js";
import "./HowSparksWork.css";

const FAQ_ITEMS = ["free", "languages", "lives", "rank", "certificates"];
const UNLOCK_KEYS = [
  "shop.frames",
  "shop.backgrounds",
  "store.tabAccents",
  "store.tabCertificates",
  "store.perk.hint_token",
  "store.perk.streak_freeze",
  "store.tabPacks",
];

export default function HowSparksWork() {
  const { t } = usePreferences();

  return (
    <div className="how-page">
      <Navbar />
      <main className="how-main">
        <header className="how-heading">
          <span className="how-eyebrow">◆ {t("rewards.diamonds")}</span>
          <h1>{t("how.title")}</h1>
          <p>{t("how.subtitle")}</p>
        </header>

        <div className="how-grid">
          <section className="how-card">
            <h2>{t("how.what.title")}</h2>
            <p>{t("how.what.text")}</p>
          </section>

          <section className="how-card">
            <h2>{t("how.earn.title")}</h2>
            <p>{t("how.earn.text")}</p>
            <p className="how-note">{t("how.earn.rule")}</p>
            <p className="how-sparks-row" aria-hidden="true">
              {"◆".repeat(5)} <span>5 → 4 → 3 → 2 → 1</span>
            </p>
          </section>

          <section className="how-card">
            <h2>{t("how.lives.title")}</h2>
            <p className="how-lives-row" aria-hidden="true">
              <span>♥</span><span>♥</span><span>♥</span>
            </p>
            <p>{t("how.lives.text")}</p>
          </section>

          <section className="how-card how-card-wide">
            <h2>{t("how.balance.title")}</h2>
            <p>{t("how.balance.text")}</p>
            <div className="how-balance-bars">
              <div className="how-balance-row">
                <span>{t("how.spendableLabel")}</span>
                <div className="how-balance-track is-spendable" role="img" aria-label={`${t("how.spendableLabel")}: 35`}>
                  <span style={{ width: "29%" }} />
                </div>
                <strong>35 ◆</strong>
              </div>
              <div className="how-balance-row">
                <span>{t("how.lifetimeLabel")}</span>
                <div className="how-balance-track is-lifetime" role="img" aria-label={`${t("how.lifetimeLabel")}: 120`}>
                  <span style={{ width: "100%" }} />
                </div>
                <strong>◆ 120</strong>
              </div>
            </div>
            <p className="how-note">{t("how.exampleNote")}</p>
          </section>

          <section className="how-card how-card-wide">
            <h2>{t("how.unlock.title")}</h2>
            <p>{t("how.unlock.text")}</p>
            <ul className="how-unlock-list">
              {UNLOCK_KEYS.map((key) => (
                <li key={key}><span aria-hidden="true">◆</span> {t(key)}</li>
              ))}
            </ul>
          </section>
        </div>

        <section className="how-faq" aria-labelledby="how-faq-title">
          <h2 id="how-faq-title">{t("how.faqTitle")}</h2>
          <div className="how-faq-list">
            {FAQ_ITEMS.map((item) => (
              <details key={item} className="how-faq-item">
                <summary>{t(`home.faq.${item}.q`)}</summary>
                <p>{t(`home.faq.${item}.a`)}</p>
              </details>
            ))}
          </div>
        </section>

        <div className="how-ctas">
          <Link className="btn btn-primary" to="/courses">{t("how.ctaCourses")}</Link>
          <Link className="btn btn-secondary" to="/rewards">{t("how.ctaRewards")}</Link>
          <Link className="btn btn-secondary" to="/leaderboard">{t("how.ctaLeaderboard")}</Link>
        </div>
      </main>
    </div>
  );
}
