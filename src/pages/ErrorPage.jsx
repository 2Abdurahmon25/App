import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Button from "../components/Button.jsx";
import usePreferences from "../context/usePreferences.js";
import "./NotFound.css";

const STATUS_KEYS = {
  403: {
    code: "403",
    titleKey: "errorPage.403.title",
    messageKey: "errorPage.403.message",
    hintKey: "errorPage.403.hint",
  },
  404: {
    code: "404",
    titleKey: "notFound.title",
    messageKey: "notFound.message",
    hintKey: "errorPage.404.hint",
  },
  500: {
    code: "500",
    titleKey: "errorPage.500.title",
    messageKey: "errorPage.500.message",
    hintKey: "errorPage.500.hint",
  },
  503: {
    code: "503",
    titleKey: "errorPage.503.title",
    messageKey: "errorPage.503.message",
    hintKey: "errorPage.503.hint",
  },
};

export default function ErrorPage({ status = 404 }) {
  const { t } = usePreferences();
  const navigate = useNavigate();
  const config = STATUS_KEYS[status] || STATUS_KEYS[404];

  return (
    <div className="not-found-page">
      <Navbar />
      <main className="not-found-main">
        <section className="not-found-card" aria-labelledby="error-page-title">
          <span className="not-found-code" aria-hidden="true">{config.code}</span>
          <h1 id="error-page-title">{t(config.titleKey)}</h1>
          <p>{t(config.messageKey)}</p>
          <p className="not-found-hint">{t(config.hintKey)}</p>
          <div className="not-found-actions">
            <Button type="button" variant="primary" onClick={() => window.location.reload()}>
              {t("errorPage.refresh")}
            </Button>
            <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
              {t("errorPage.goBack")}
            </Button>
            <Link className="btn btn-secondary" to="/">
              {t("notFound.backHome")}
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
