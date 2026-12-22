import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import AvatarBadge from "../components/AvatarBadge.jsx";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import {
  equipStoreItem,
  getPracticePack,
  getRewardsSummary,
  getStoreItems,
  purchaseStoreItem,
} from "../api/rewards.js";
import "./RewardsStore.css";

const TABS = [
  { id: "cosmetics", labelKey: "store.tabCosmetics" },
  { id: "accents", labelKey: "store.tabAccents" },
  { id: "certificates", labelKey: "store.tabCertificates" },
  { id: "perks", labelKey: "store.tabPerks" },
  { id: "packs", labelKey: "store.tabPacks" },
];

function errorText(error, t) {
  if (error?.code === "INSUFFICIENT_SPARKS") return t("shop.insufficient");
  if (error?.code === "STORE_ITEM_ALREADY_OWNED") return t("shop.alreadyOwned");
  if (error?.code === "PERK_CAP_REACHED") return error.message || t("shop.loadError");
  return error?.message || t("shop.loadError");
}

function CertificatePreview({ themeId, t, userName }) {
  return (
    <div className={`cert-preview cert-theme-${themeId}`} aria-hidden="true">
      <span className="cert-preview-brand">Academia<span>.</span></span>
      <span className="cert-preview-title">{t("store.certificatePreviewTitle")}</span>
      <span className="cert-preview-name">{userName}</span>
      <span className="cert-preview-line" />
    </div>
  );
}

function PracticeDrill({ pack, t }) {
  const [answers, setAnswers] = useState({});
  const [checked, setChecked] = useState(false);
  const [drillError, setDrillError] = useState("");
  const questions = pack?.questions || [];

  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;
  const correctCount = questions.filter((q) => answers[q.id] === q.answerIndex).length;

  return (
    <div className="store-drill">
      {questions.map((question, index) => (
        <fieldset key={question.id} className="store-drill-question">
          <legend>{index + 1}. {question.prompt}</legend>
          {question.options.map((option, optionIndex) => {
            const isPicked = answers[question.id] === optionIndex;
            const stateClass = !checked
              ? ""
              : optionIndex === question.answerIndex
                ? "is-correct"
                : isPicked
                  ? "is-wrong"
                  : "";
            return (
              <button
                key={option}
                type="button"
                className={`store-drill-option ${stateClass}`}
                aria-pressed={isPicked}
                disabled={checked}
                onClick={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))}
              >
                {option}
              </button>
            );
          })}
          {checked && question.explanation && (
            <p className="store-drill-explanation">{question.explanation}</p>
          )}
        </fieldset>
      ))}
      {drillError && <p className="store-error" role="alert">{drillError}</p>}
      {checked && (
        <p className="store-drill-score" role="status">
          {t("store.drillScore", { correct: correctCount, total: questions.length })}
        </p>
      )}
      <div className="store-drill-actions">
        {!checked ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (answeredCount < questions.length) {
                setDrillError(t("store.drillPickFirst"));
                return;
              }
              setDrillError("");
              setChecked(true);
            }}
          >
            {t("store.drillCheck")}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setAnswers({});
              setChecked(false);
              setDrillError("");
            }}
          >
            {t("store.drillReset")}
          </button>
        )}
      </div>
    </div>
  );
}

export default function RewardsStore() {
  const { user, request } = useAuth();
  const { t, language } = usePreferences();
  const [activeTab, setActiveTab] = useState("cosmetics");
  const [store, setStore] = useState(null);
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyItemId, setBusyItemId] = useState("");
  const [previewFrame, setPreviewFrame] = useState("none");
  const [previewBackground, setPreviewBackground] = useState("default");
  const [previewAccent, setPreviewAccent] = useState("forest");
  const [previewCertificate, setPreviewCertificate] = useState("classic");
  const [openPackId, setOpenPackId] = useState("");
  const [packContent, setPackContent] = useState(null);
  const [packError, setPackError] = useState("");
  const [equippedAccent, setEquippedAccent] = useState("forest");

  const openPack = useCallback(async (packId) => {
    setOpenPackId(packId);
    setPackError("");
    setPackContent(null);
    try {
      const data = await getPracticePack(request, packId, language);
      setPackContent(data.pack || data);
    } catch (err) {
      setPackError(err.message);
    }
  }, [request, language]);

  useEffect(() => {
    if (!openPackId) return undefined;
    let active = true;
    getPracticePack(request, openPackId, language)
      .then((data) => {
        if (active) setPackContent(data.pack || data);
      })
      .catch((err) => {
        if (active) setPackError(err.message);
      });
    return () => {
      active = false;
    };
  }, [language, openPackId, request]);

  const loadStore = useCallback(async () => {
    const [storeData, summaryData] = await Promise.all([
      getStoreItems(request),
      getRewardsSummary(request).catch(() => null),
    ]);
    setError("");
    setStore(storeData);
    setSummary(summaryData);
    setPreviewFrame(storeData.equippedFrame || "none");
    setPreviewBackground(storeData.equippedBackground || "default");
    setPreviewAccent(storeData.equippedAccentTheme || "forest");
    setEquippedAccent(storeData.equippedAccentTheme || "forest");
    setPreviewCertificate(storeData.equippedCertificateTheme || "classic");
    return storeData;
  }, [request]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      loadStore()
        .catch((loadError) => {
          if (active) setError(loadError.message || t("shop.loadError"));
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadStore, t]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.accent = previewAccent;
    return () => {
      root.dataset.accent = equippedAccent;
    };
  }, [previewAccent, equippedAccent]);

  async function act(item, action) {
    setBusyItemId(item.id);
    setError("");
    try {
      const fresh = action === "buy"
        ? await purchaseStoreItem(request, item.id, item.kind)
        : await equipStoreItem(request, item.kind, item.id);
      if (action === "equip" && item.kind === "accent_theme") {
        setEquippedAccent(item.id);
        setPreviewAccent(item.id);
        window.localStorage.setItem("edu-accent", item.id);
      }
      void fresh;
      await loadStore();
    } catch (actionError) {
      setError(errorText(actionError, t));
    } finally {
      setBusyItemId("");
    }
  }

  function previewAccentTheme(item) {
    setPreviewAccent(item.id);
  }

  function priceLabel(item) {
    return item.priceSparks === 0
      ? t("store.free")
      : `◆ ${t("shop.priceDiamonds", { price: item.priceSparks })}`;
  }

  function actionButton(item) {
    if (item.equipped) {
      return (
        <button type="button" className="btn btn-secondary store-item-btn" disabled>
          ✓ {t("shop.equipped")}
        </button>
      );
    }
    if (item.owned) {
      return (
        <button
          type="button"
          className="btn btn-primary store-item-btn"
          disabled={busyItemId === item.id}
          onClick={() => act(item, "equip")}
        >
          {busyItemId === item.id ? t("shop.working") : t("shop.equip")}
        </button>
      );
    }
    return (
      <button
        type="button"
        className="btn btn-primary store-item-btn"
        disabled={busyItemId === item.id || item.atCap}
        onClick={() => act(item, "buy")}
      >
        {busyItemId === item.id ? t("shop.working") : t("shop.buy")}
      </button>
    );
  }

  function renderCosmeticGrid(items, kind) {
    return (
      <div className="shop-items-grid">
        {items.map((item) => {
          const isPreviewed = kind === "frame"
            ? previewFrame === item.id
            : previewBackground === item.id;
          return (
            <article key={`${kind}-${item.id}`} className={`shop-item-card ${isPreviewed ? "is-previewed" : ""}`}>
              <button
                type="button"
                className="shop-item-preview"
                aria-pressed={isPreviewed}
                aria-label={t(item.labelKey)}
                onClick={() => (kind === "frame" ? setPreviewFrame(item.id) : setPreviewBackground(item.id))}
              >
                <AvatarBadge
                  user={user}
                  equippedFrame={kind === "frame" ? item.id : previewFrame}
                  equippedBackground={kind === "background" ? item.id : previewBackground}
                  size="lg"
                />
                <span>{t(item.labelKey)}</span>
              </button>
              <p className="shop-item-price">{priceLabel(item)}</p>
              {actionButton(item)}
            </article>
          );
        })}
      </div>
    );
  }

  const balance = store?.sparksBalance ?? summary?.sparksBalance ?? 0;
  const hintTokens = store?.hintTokens ?? summary?.hintTokens ?? 0;
  const streakFreezes = store?.streakFreezes ?? summary?.streakFreezes ?? 0;

  return (
    <div className="shop-page rewards-store-page">
      <Navbar />
      <main className="shop-main">
        <header className="shop-heading">
          <span className="shop-eyebrow">{t("rewards.diamonds")}</span>
          <h1>{t("store.title")}</h1>
          <p>{t("store.subtitle")}</p>
          <div className="store-wallet-chips" role="status">
            <span className="store-wallet-chip is-balance">◆ {balance} {t("rewards.spendable")}</span>
            <span className="store-wallet-chip">{t("learning.hintTokens", { count: hintTokens })}</span>
            <span className="store-wallet-chip">
              {t("store.capOf", { count: streakFreezes, max: 2 })} {t("dashboard.freezesLabel")}
            </span>
          </div>
          <p className="store-free-note" role="note">{t("rewards.freeCoreNote")}</p>
          <Link className="shop-leaderboard-link" to="/how-sparks-work">
            {t("nav.howSparks")} →
          </Link>
        </header>

        {error && <p className="shop-error" role="alert">{error}</p>}
        {isLoading && <p className="shop-loading" role="status">{t("catalog.loading")}</p>}

        {!isLoading && store && (
          <>
            <section className="shop-preview-panel" aria-labelledby="store-preview-title">
              <h2 id="store-preview-title">{t("store.previewTitle")}</h2>
              <div className="store-preview-row">
                <AvatarBadge
                  user={user}
                  equippedFrame={previewFrame}
                  equippedBackground={previewBackground}
                  size="xl"
                />
                <div className="store-preview-side">
                  <span className="store-preview-accent-label">{t("store.activeAccent")}</span>
                  <strong>{t(`store.accent.${previewAccent}`)}</strong>
                  <CertificatePreview themeId={previewCertificate} t={t} userName={user?.name} />
                </div>
              </div>
            </section>

            <div className="store-tabs" role="tablist" aria-label={t("store.title")}>
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`store-tab-${tab.id}`}
                  className={`store-tab ${activeTab === tab.id ? "is-active" : ""}`}
                  aria-selected={activeTab === tab.id}
                  aria-controls={`store-panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {t(tab.labelKey)}
                </button>
              ))}
            </div>

            {activeTab === "cosmetics" && (
              <div role="tabpanel" id="store-panel-cosmetics" aria-labelledby="store-tab-cosmetics">
                <section className="shop-section" aria-labelledby="store-frames-title">
                  <h2 id="store-frames-title">{t("shop.frames")}</h2>
                  {renderCosmeticGrid(store.frames, "frame")}
                </section>
                <section className="shop-section" aria-labelledby="store-backgrounds-title">
                  <h2 id="store-backgrounds-title">{t("shop.backgrounds")}</h2>
                  {renderCosmeticGrid(store.backgrounds, "background")}
                </section>
              </div>
            )}

            {activeTab === "accents" && (
              <div role="tabpanel" id="store-panel-accents" aria-labelledby="store-tab-accents">
                <section className="shop-section" aria-labelledby="store-accents-title">
                  <h2 id="store-accents-title">{t("store.tabAccents")}</h2>
                  <div className="store-theme-grid">
                    {(store.accentThemes || []).map((item) => (
                      <article
                        key={item.id}
                        className={`store-theme-card ${previewAccent === item.id ? "is-previewed" : ""}`}
                      >
                        <button
                          type="button"
                          className="store-theme-swatch-wrap"
                          aria-pressed={previewAccent === item.id}
                          aria-label={t(item.labelKey)}
                          onClick={() => previewAccentTheme(item)}
                        >
                          <span className={`store-accent-swatch accent-swatch-${item.id}`} aria-hidden="true">
                            <span /> <span /> <span />
                          </span>
                          <span>{t(item.labelKey)}</span>
                        </button>
                        <p className="shop-item-price">{priceLabel(item)}</p>
                        {actionButton(item)}
                      </article>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {activeTab === "certificates" && (
              <div role="tabpanel" id="store-panel-certificates" aria-labelledby="store-tab-certificates">
                <section className="shop-section" aria-labelledby="store-certs-title">
                  <h2 id="store-certs-title">{t("store.tabCertificates")}</h2>
                  <div className="store-theme-grid">
                    {(store.certificateThemes || []).map((item) => (
                      <article
                        key={item.id}
                        className={`store-theme-card ${previewCertificate === item.id ? "is-previewed" : ""}`}
                      >
                        <button
                          type="button"
                          className="store-theme-swatch-wrap"
                          aria-pressed={previewCertificate === item.id}
                          aria-label={t(item.labelKey)}
                          onClick={() => setPreviewCertificate(item.id)}
                        >
                          <CertificatePreview themeId={item.id} t={t} userName={user?.name} />
                          <span>{t(item.labelKey)}</span>
                        </button>
                        <p className="shop-item-price">{priceLabel(item)}</p>
                        {actionButton(item)}
                      </article>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {activeTab === "perks" && (
              <div role="tabpanel" id="store-panel-perks" aria-labelledby="store-tab-perks">
                <section className="shop-section" aria-labelledby="store-perks-title">
                  <h2 id="store-perks-title">{t("store.tabPerks")}</h2>
                  <div className="store-theme-grid">
                    {(store.perks || []).map((item) => {
                      const isHint = item.id === "hint_token";
                      const count = isHint ? hintTokens : streakFreezes;
                      const max = isHint ? 20 : 2;
                      return (
                        <article key={item.id} className="store-theme-card">
                          <span className="store-perk-icon" aria-hidden="true">{isHint ? "💡" : "❄"}</span>
                          <h3>{t(item.labelKey)}</h3>
                          <p className="store-perk-desc">
                            {t(isHint ? "store.perk.hintTokenDesc" : "store.perk.streakFreezeDesc")}
                          </p>
                          <p className="store-cap-label">{t("store.capOf", { count, max })}</p>
                          <div className="store-cap-track" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={count} aria-label={t(item.labelKey)}>
                            <span style={{ width: `${Math.min(100, (count / max) * 100)}%` }} />
                          </div>
                          <p className="shop-item-price">{priceLabel(item)}</p>
                          {actionButton(item)}
                        </article>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {activeTab === "packs" && (
              <div role="tabpanel" id="store-panel-packs" aria-labelledby="store-tab-packs">
                <section className="shop-section" aria-labelledby="store-packs-title">
                  <h2 id="store-packs-title">{t("store.tabPacks")}</h2>
                  <div className="store-theme-grid">
                    {(store.practicePacks || []).map((item) => (
                      <article key={item.id} className="store-theme-card">
                        <span className="store-perk-icon" aria-hidden="true">✎</span>
                        <h3>{t(item.labelKey)}</h3>
                        <p className="store-perk-desc">
                          {item.owned ? t("store.pack.unlocked") : t("store.pack.locked")}
                        </p>
                        <p className="shop-item-price">{priceLabel(item)}</p>
                        {item.owned ? (
                          <button
                            type="button"
                            className="btn btn-primary store-item-btn"
                            onClick={() => (openPackId === item.id
                              ? setOpenPackId("")
                              : openPack(item.id))}
                          >
                            {t("store.pack.open")}
                          </button>
                        ) : (
                          actionButton(item)
                        )}
                      </article>
                    ))}
                  </div>
                  {packError && <p className="store-error" role="alert">{packError}</p>}
                  {openPackId && packContent && (
                    <PracticeDrill
                      key={packContent.id}
                      pack={packContent}
                      t={t}
                    />
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
