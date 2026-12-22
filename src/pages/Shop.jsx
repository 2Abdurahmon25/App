import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import AvatarBadge from "../components/AvatarBadge.jsx";
import useAuth from "../context/useAuth.js";
import usePreferences from "../context/usePreferences.js";
import {
  equipShopItem,
  getRewardsSummary,
  getShopItems,
  purchaseShopItem,
} from "../api/rewards.js";
import "./Shop.css";

function errorText(error, t) {
  if (error?.code === "INSUFFICIENT_DIAMONDS") return t("shop.insufficient");
  if (error?.code === "SHOP_ITEM_ALREADY_OWNED") return t("shop.alreadyOwned");
  return error?.message || t("shop.loadError");
}

export default function Shop() {
  const { user, request } = useAuth();
  const { t } = usePreferences();
  const [shop, setShop] = useState(null);
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyItemId, setBusyItemId] = useState("");
  const [previewFrame, setPreviewFrame] = useState("none");
  const [previewBackground, setPreviewBackground] = useState("default");

  const loadShop = useCallback(async () => {
    const [shopData, summaryData] = await Promise.all([
      getShopItems(request),
      getRewardsSummary(request).catch(() => null),
    ]);
    setError("");
    setShop(shopData);
    setSummary(summaryData);
    setPreviewFrame(shopData.equippedFrame || "none");
    setPreviewBackground(shopData.equippedBackground || "default");
    return shopData;
  }, [request]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      loadShop()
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
  }, [loadShop, t]);

  async function act(item, action) {
    setBusyItemId(item.id);
    setError("");
    try {
      if (action === "buy") {
        await purchaseShopItem(request, item.id);
      } else {
        await equipShopItem(request, item.kind, item.id);
      }
      await loadShop();
    } catch (actionError) {
      setError(errorText(actionError, t));
    } finally {
      setBusyItemId("");
    }
  }

  function renderGrid(items, kind) {
    if (!items?.length) return null;
    return (
      <div className="shop-items-grid">
        {items.map((item) => {
          const isPreviewed = kind === "frame"
            ? previewFrame === item.id
            : previewBackground === item.id;
          // Backend catalog ids are unchanged; display labels follow the
          // current frame/background naming (Aurora/Obsidian frames, Ocean).
          const labelKey = item.id === "diamond" && kind === "frame"
            ? "home.frame.obsidian"
            : item.id === "aurora" && kind === "background"
              ? "home.background.ocean"
              : item.labelKey;
          return (
            <article
              key={item.id}
              className={`shop-item-card ${isPreviewed ? "is-previewed" : ""}`}
            >
              <button
                type="button"
                className="shop-item-preview"
                aria-pressed={isPreviewed}
                aria-label={t(labelKey)}
                onClick={() => (kind === "frame"
                  ? setPreviewFrame(item.id)
                  : setPreviewBackground(item.id))}
              >
                <AvatarBadge
                  user={user}
                  equippedFrame={kind === "frame" ? item.id : previewFrame}
                  equippedBackground={kind === "background" ? item.id : previewBackground}
                  size="lg"
                />
                <span>{t(labelKey)}</span>
              </button>
              <p className="shop-item-price">◆ {t("shop.priceDiamonds", { price: item.priceDiamonds })}</p>
              {item.equipped ? (
                <button type="button" className="btn btn-secondary shop-item-btn" disabled>
                  ✓ {t("shop.equipped")}
                </button>
              ) : item.owned ? (
                <button
                  type="button"
                  className="btn btn-primary shop-item-btn"
                  disabled={busyItemId === item.id}
                  onClick={() => act(item, "equip")}
                >
                  {busyItemId === item.id ? t("shop.working") : t("shop.equip")}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary shop-item-btn"
                  disabled={busyItemId === item.id}
                  onClick={() => act(item, "buy")}
                >
                  {busyItemId === item.id ? t("shop.working") : t("shop.buy")}
                </button>
              )}
            </article>
          );
        })}
      </div>
    );
  }

  const balance = shop?.diamondsBalance ?? summary?.diamondsBalance ?? 0;

  return (
    <div className="shop-page">
      <Navbar />
      <main className="shop-main">
        <header className="shop-heading">
          <span className="shop-eyebrow">{t("rewards.diamonds")}</span>
          <h1>{t("shop.title")}</h1>
          <p>{t("shop.subtitle")}</p>
          <p className="shop-balance" role="status">
            ◆ {balance} {t("rewards.spendable")}
            {summary?.diamondsEarnedTotal != null && (
              <> · {summary.diamondsEarnedTotal} {t("rewards.lifetimeEarned")}</>
            )}
          </p>
        </header>

        {error && (
          <p className="shop-error" role="alert">{error}</p>
        )}

        {isLoading && (
          <p className="shop-loading" role="status">{t("catalog.loading")}</p>
        )}

        {!isLoading && shop && (
          <>
            <section className="shop-preview-panel" aria-labelledby="shop-preview-title">
              <h2 id="shop-preview-title">{t("shop.previewTitle")}</h2>
              <AvatarBadge
                user={user}
                equippedFrame={previewFrame}
                equippedBackground={previewBackground}
                size="xl"
              />
              <p>{user?.name}</p>
            </section>

            <section className="shop-section" aria-labelledby="shop-frames-title">
              <h2 id="shop-frames-title">{t("shop.frames")}</h2>
              {renderGrid(shop.frames, "frame")}
            </section>

            <section className="shop-section" aria-labelledby="shop-backgrounds-title">
              <h2 id="shop-backgrounds-title">{t("shop.backgrounds")}</h2>
              {renderGrid(shop.backgrounds, "background")}
            </section>

            <p className="shop-rank-note" role="note">{t("shop.rankNote")}</p>

            {summary?.transactions?.length > 0 && (
              <section className="shop-section" aria-labelledby="shop-transactions-title">
                <h2 id="shop-transactions-title">{t("rewards.recentTransactions")}</h2>
                <ul className="shop-transactions">
                  {summary.transactions.slice(0, 8).map((transaction) => (
                    <li key={transaction.id}>
                      <span>
                        {t(transaction.type === "shop_purchase" ? "rewards.typeShop" : "rewards.typeQuiz")}
                      </span>
                      <strong className={transaction.amount < 0 ? "is-negative" : "is-positive"}>
                        {transaction.amount > 0 ? `+${transaction.amount}` : transaction.amount} ◆
                      </strong>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <Link className="shop-leaderboard-link" to="/leaderboard">
              {t("rewards.leaderboardLink")} →
            </Link>
          </>
        )}
      </main>
    </div>
  );
}
