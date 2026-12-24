import { useMemo, useState } from "react";
import usePreferences from "../context/usePreferences.js";
import ChessPieceSvg from "./ChessPieceSvg.jsx";
import {
  CHESS_LESSONS,
  RANKS,
  FILES,
  applyMove,
  getLegalMoves,
} from "./chessLogic.js";
import "./ChessLessonBoard.css";

export default function ChessLessonBoard({ lessonId, onNextLesson }) {
  const { t } = usePreferences();
  const initialIndex = useMemo(() => {
    const idx = CHESS_LESSONS.findIndex((item) => item.id === lessonId);
    return idx >= 0 ? idx : 0;
  }, [lessonId]);

  const [lessonIndex, setLessonIndex] = useState(initialIndex);
  const currentLesson = CHESS_LESSONS[lessonIndex];

  const [board, setBoard] = useState(() => ({ ...currentLesson.initialBoard }));
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [feedback, setFeedback] = useState({ type: "idle", text: "" });
  const [showHint, setShowHint] = useState(false);

  const legalMoves = useMemo(() => {
    if (!selectedSquare) return [];
    return getLegalMoves(board, selectedSquare);
  }, [board, selectedSquare]);

  const isCompleted = stepIndex >= currentLesson.steps.length;

  const handleReset = () => {
    setBoard({ ...currentLesson.initialBoard });
    setStepIndex(0);
    setSelectedSquare(null);
    setFeedback({ type: "idle", text: "" });
    setShowHint(false);
  };

  const attemptMove = (from, to) => {
    if (isCompleted) return;
    const legal = getLegalMoves(board, from);
    if (!legal.includes(to)) {
      setFeedback({ type: "error", text: "Illegal move. Try again!" });
      setSelectedSquare(null);
      return;
    }

    const expected = currentLesson.steps[stepIndex];
    const matchesFrom = expected.from === from;
    const matchesTo = expected.anyOf ? expected.anyOf.includes(to) : expected.to === to;

    if (!matchesFrom || !matchesTo) {
      setFeedback({ type: "error", text: t("chess.tryAgain") });
      setSelectedSquare(null);
      return;
    }

    setBoard(applyMove(board, from, to));
    setSelectedSquare(null);
    const nextStep = stepIndex + 1;
    setStepIndex(nextStep);
    setFeedback({
      type: "success",
      text: nextStep >= currentLesson.steps.length ? t("chess.lessonComplete") : t("chess.nextMove"),
    });
  };

  const handleSquareClick = (square) => {
    if (isCompleted) return;
    if (selectedSquare && legalMoves.includes(square)) {
      attemptMove(selectedSquare, square);
      return;
    }
    const piece = board[square];
    if (piece && piece[0] === "w") {
      setSelectedSquare(square === selectedSquare ? null : square);
      return;
    }
    if (selectedSquare) {
      setFeedback({ type: "error", text: "Try again! Select a highlighted square." });
      setSelectedSquare(null);
    }
  };

  const handleNext = () => {
    if (lessonIndex < CHESS_LESSONS.length - 1) {
      const nextIdx = lessonIndex + 1;
      setLessonIndex(nextIdx);
      setBoard({ ...CHESS_LESSONS[nextIdx].initialBoard });
      setStepIndex(0);
      setSelectedSquare(null);
      setFeedback({ type: "idle", text: "" });
      setShowHint(false);
    }
    if (typeof onNextLesson === "function") {
      onNextLesson();
    }
  };

  return (
    <section className="chess-lesson-card" aria-label="Interactive Chessboard">
      <div className="chess-lesson-header">
        <div>
          <span className="chess-lesson-progress">
            {t("chess.lessonProgress", { number: currentLesson.number, total: CHESS_LESSONS.length })}
          </span>
          <h2>{t(`chess.lessons.${currentLesson.id}.title`, { defaultValue: currentLesson.title })}</h2>
          <p className="chess-lesson-instruction">
            {t(`chess.lessons.${currentLesson.id}.instruction`, { defaultValue: currentLesson.instruction })}
          </p>
        </div>
      </div>

      <div className="chess-board-wrapper">
        <div className="chess-board" role="grid" aria-label="8 by 8 chessboard">
          {RANKS.map((rank, rIdx) =>
            FILES.map((file, fIdx) => {
              const square = `${file}${rank}`;
              const isLight = (rIdx + fIdx) % 2 === 0;
              const piece = board[square];
              const isSelected = selectedSquare === square;
              const isLegal = legalMoves.includes(square);
              const isCapture = isLegal && Boolean(piece);

              return (
                <button
                  key={square}
                  type="button"
                  className={[
                    "chess-square",
                    isLight ? "light" : "dark",
                    isSelected ? "selected" : "",
                    isLegal ? "legal" : "",
                    isCapture ? "capture" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => handleSquareClick(square)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const fromSq = e.dataTransfer.getData("text/plain");
                    if (fromSq) attemptMove(fromSq, square);
                  }}
                  aria-label={`Square ${square}${piece ? ` with ${piece}` : ""}`}
                >
                  {fIdx === 0 && <span className="coord-rank">{rank}</span>}
                  {rIdx === 7 && <span className="coord-file">{file}</span>}
                  {piece && (
                    <span
                      className={`chess-piece ${piece[0] === "w" ? "white" : "black"}`}
                      draggable={piece[0] === "w" && !isCompleted}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", square);
                        setSelectedSquare(square);
                      }}
                    >
                      <ChessPieceSvg piece={{ color: piece[0], type: piece[1].toLowerCase() }} />
                    </span>
                  )}
                </button>
              );
            }),
          )}
        </div>
      </div>

      {feedback.text && (
        <div className={`chess-feedback ${feedback.type}`} role="status">
          {feedback.text}
        </div>
      )}

      {showHint && (
        <div className="chess-hint" role="note">
          <strong>{t("chess.hintLabel")}:</strong>{" "}
          {t(`chess.lessons.${currentLesson.id}.hint`, { defaultValue: currentLesson.hint })}
        </div>
      )}

      <div className="chess-controls">
        <button type="button" className="chess-btn secondary" onClick={handleReset}>
          {t("chess.resetLesson")}
        </button>
        <button type="button" className="chess-btn secondary" onClick={() => setShowHint((prev) => !prev)}>
          {showHint ? t("chess.hideHint") : t("chess.hint")}
        </button>
        <button
          type="button"
          className="chess-btn primary"
          onClick={handleNext}
          disabled={!isCompleted}
        >
          {lessonIndex < CHESS_LESSONS.length - 1 ? t("chess.nextLesson") : t("chess.finishCourse")}
        </button>
      </div>
    </section>
  );
}
