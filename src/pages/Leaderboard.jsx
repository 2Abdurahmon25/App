import { useEffect, useState } from "react";
import Navbar from "../components/Navbar.jsx";
import AvatarBadge from "../components/AvatarBadge.jsx";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import { getLeaderboard } from "../api/rewards.js";
import "./Leaderboard.css";

export default function Leaderboard() {
  const { request } = useAuth();
  const { t } = usePreferences();
  const [region, setRegion] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getLeaderboard(request, { region, page, limit: 20 })
      .then((result) => {
        if (active) {
          setError("");
          setData(result);
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || t("leaderboard.loadError"));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [request, region, page, t]);

  const leaders = data?.leaders || data?.items || [];
  const pagination = data?.pagination;
  const totalPages = pagination?.totalPages || 1;
  const currentUser = data?.currentUser;

  return (
    <div className="leaderboard-page">
      <Navbar />
      <main className="leaderboard-main">
        <header className="leaderboard-heading">
          <span className="leaderboard-eyebrow">{t("rewards.diamonds")}</span>
          <h1>{t("leaderboard.title")}</h1>
          <p>{t("leaderboard.subtitle")}</p>
        </header>

        <div className="leaderboard-controls">
          <label htmlFor="leaderboard-region">{t("leaderboard.regionLabel")}</label>
          <select
            id="leaderboard-region"
            value={region}
            onChange={(event) => {
              setIsLoading(true);
              setRegion(event.target.value);
              setPage(1);
            }}
          >
            <option value="">{t("leaderboard.global")}</option>
            {(data?.regions || []).map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </div>

        {currentUser && (
          <section className="leaderboard-own-rank" aria-labelledby="leaderboard-own-title">
            <div>
              <span id="leaderboard-own-title">{t("leaderboard.yourRank")}</span>
              <strong>#{currentUser.rank}</strong>
            </div>
            <AvatarBadge user={currentUser} size="md" />
            <div className="leaderboard-own-copy">
              <strong>{currentUser.name}</strong>
              <small>
                {currentUser.region || t("leaderboard.global")} · ◆ {currentUser.sparksEarnedTotal} {t("rewards.lifetimeEarned")}
              </small>
            </div>
          </section>
        )}

        {error && <p className="leaderboard-error" role="alert">{error}</p>}
        {isLoading && <p className="leaderboard-loading" role="status">{t("catalog.loading")}</p>}

        {!isLoading && !error && leaders.length === 0 && (
          <p className="leaderboard-empty">{t("leaderboard.empty")}</p>
        )}

        {!isLoading && leaders.length > 0 && (
          <>
            <div className="leaderboard-table-wrap">
              <table className="leaderboard-table">
                <thead>
                  <tr>
                    <th scope="col">{t("rewards.currentRank")}</th>
                    <th scope="col">{t("leaderboard.learner")}</th>
                    <th scope="col">{t("leaderboard.regionLabel")}</th>
                    <th scope="col">◆ {t("rewards.lifetimeEarned")}</th>
                  </tr>
                </thead>
                <tbody>
                  {leaders.map((entry) => (
                    <tr
                      key={`${entry.rank}-${entry.name}`}
                      className={entry.isCurrentUser ? "is-current-user" : ""}
                    >
                      <th scope="row" className={`leaderboard-rank leaderboard-rank-${entry.rank}`}>
                        #{entry.rank}
                      </th>
                      <td>
                        <span className="leaderboard-learner">
                          <AvatarBadge user={entry} size="sm" />
                          <span>
                            {entry.name}
                            {entry.isCurrentUser && (
                              <span className="leaderboard-you-badge">{t("leaderboard.youBadge")}</span>
                            )}
                          </span>
                        </span>
                      </td>
                      <td>{entry.region || "—"}</td>
                      <td className="leaderboard-total">{entry.sparksEarnedTotal}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <nav className="leaderboard-pagination" aria-label={t("leaderboard.title")}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={page <= 1}
                onClick={() => { setIsLoading(true); setPage((current) => Math.max(1, current - 1)); }}
              >
                {t("leaderboard.previous")}
              </button>
              <span>{t("leaderboard.pageOf", { page, total: totalPages })}</span>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={page >= totalPages}
                onClick={() => { setIsLoading(true); setPage((current) => Math.min(totalPages, current + 1)); }}
              >
                {t("leaderboard.next")}
              </button>
            </nav>
          </>
        )}
      </main>
    </div>
  );
}
