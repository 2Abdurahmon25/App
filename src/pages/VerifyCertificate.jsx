import { useContext, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import PreferencesContext from "../context/preferencesContext.js";
import "./VerifyCertificate.css";

const API_BASE = import.meta.env.VITE_API_URL || "";

export default function VerifyCertificate() {
  const { code = "" } = useParams();
  const { t } = useContext(PreferencesContext);
  const [state, setState] = useState({ status: "loading", data: null });

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/certificates/verify/${encodeURIComponent(code)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({ valid: false }));
        if (!active) return;
        setState({ status: res.ok && data.valid ? "valid" : "invalid", data });
      })
      .catch(() => {
        if (active) setState({ status: "invalid", data: { valid: false } });
      });
    return () => {
      active = false;
    };
  }, [code]);

  return (
    <main className="verify-page">
      <section className="verify-card">
        <p className="verify-eyebrow">Academia</p>
        <h1>{t("certificate.verifyTitle")}</h1>
        {state.status === "loading" && <p>{t("certificate.verifying")}</p>}
        {state.status === "valid" && (
          <div className="verify-result is-valid" role="status">
            <p className="verify-badge">{t("certificate.validBadge")}</p>
            <dl className="verify-details">
              <div>
                <dt>{t("certificate.recipient")}</dt>
                <dd>{state.data.studentName}</dd>
              </div>
              <div>
                <dt>{t("certificate.course")}</dt>
                <dd>{state.data.courseTitle}</dd>
              </div>
              <div>
                <dt>{t("certificate.issuedOn")}</dt>
                <dd>{new Date(state.data.issuedAt).toLocaleDateString()}</dd>
              </div>
              <div>
                <dt>{t("certificate.codeLabel")}</dt>
                <dd><code>{code}</code></dd>
              </div>
            </dl>
          </div>
        )}
        {state.status === "invalid" && (
          <div className="verify-result is-invalid" role="alert">
            <p>{t("certificate.invalidMessage")}</p>
          </div>
        )}
        <Link className="verify-home-link" to="/">{t("certificate.backHome")}</Link>
      </section>
    </main>
  );
}
