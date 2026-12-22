import { useMemo, useState } from "react";
import usePreferences from "../context/usePreferences.js";
import "./FlashcardDeck.css";

export default function FlashcardDeck({ flashcards = [], takeaways = [] }) {
  const { t } = usePreferences();

  const initialCards = useMemo(() => {
    if (Array.isArray(flashcards) && flashcards.length > 0) {
      return flashcards.map((card, i) => ({
        id: card._id || `fc-${i}`,
        front: card.front,
        back: card.back,
      }));
    }
    if (Array.isArray(takeaways) && takeaways.length > 0) {
      return takeaways.map((item, i) => ({
        id: `tk-${i}`,
        front: `${t("flashcards.keyTakeaway")} #${i + 1}`,
        back: item,
      }));
    }
    return [];
  }, [flashcards, takeaways, t]);

  const [cards, setCards] = useState(initialCards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [masteredIds, setMasteredIds] = useState(() => new Set());

  if (cards.length === 0) return null;

  const safeIndex = Math.min(index, cards.length - 1);
  const current = cards[safeIndex];
  const masteredCount = masteredIds.size;
  const progressPct = Math.round((masteredCount / cards.length) * 100);

  const go = (delta) => {
    setFlipped(false);
    setIndex((prev) => (prev + delta + cards.length) % cards.length);
  };

  const markStatus = (isMastered) => {
    setMasteredIds((prev) => {
      const next = new Set(prev);
      if (isMastered) next.add(current.id);
      else next.delete(current.id);
      return next;
    });
    go(1);
  };

  const handleShuffle = () => {
    setFlipped(false);
    setIndex(0);
    setCards((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
  };

  const handleKeyDown = (event) => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      setFlipped((f) => !f);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      go(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(-1);
    }
  };

  return (
    <section className="flashcard-deck" aria-label={t("flashcards.title")}>
      <header className="flashcard-header">
        <div>
          <h3>{t("flashcards.title")}</h3>
          <span className="flashcard-meta">
            {safeIndex + 1} / {cards.length} · {masteredCount} {t("flashcards.mastered")}
          </span>
        </div>
        <button type="button" className="flashcard-btn" onClick={handleShuffle}>
          {t("flashcards.shuffle")}
        </button>
      </header>

      <div className="flashcard-progress" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
        <div className="flashcard-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      <div
        role="button"
        tabIndex={0}
        className={`flashcard-card${flipped ? " is-flipped" : ""}`}
        onClick={() => setFlipped((f) => !f)}
        onKeyDown={handleKeyDown}
        aria-label={flipped ? current.back : current.front}
      >
        <span className="flashcard-side-label">
          {flipped ? t("flashcards.back") : t("flashcards.front")}
        </span>
        <p className="flashcard-content">{flipped ? current.back : current.front}</p>
        <span className="flashcard-hint">{t("flashcards.flipHint")}</span>
      </div>

      <div className="flashcard-controls">
        <button type="button" className="flashcard-btn" onClick={() => go(-1)}>
          ← {t("flashcards.prev")}
        </button>
        <div className="flashcard-status-actions">
          <button type="button" className="flashcard-btn" onClick={() => markStatus(false)}>
            {t("flashcards.stillLearning")}
          </button>
          <button type="button" className="flashcard-btn is-mastered" onClick={() => markStatus(true)}>
            {t("flashcards.markMastered")}
          </button>
        </div>
        <button type="button" className="flashcard-btn" onClick={() => go(1)}>
          {t("flashcards.next")} →
        </button>
      </div>
    </section>
  );
}
