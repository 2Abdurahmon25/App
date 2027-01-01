import { useEffect, useMemo, useRef, useState } from "react";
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

const PIECE_NAMES = {
  p: "pawn",
  r: "rook",
  n: "knight",
  b: "bishop",
  q: "queen",
  k: "king",
};

function squareToGrid(square) {
  const fileIdx = FILES.indexOf(square[0]);
  const rankIdx = RANKS.indexOf(square[1]);
  return { fileIdx, rankIdx };
}

function buildPieceRoster(initialBoard) {
  const pieces = [];
  let seq = 0;
  for (const [square, code] of Object.entries(initialBoard)) {
    pieces.push({ id: `p-${seq++}-${code}`, code, square });
  }
  return pieces;
}

export default function ChessLessonBoard({ lessonId, onNextLesson }) {
  const { t } = usePreferences();
  const initialIndex = useMemo(() => {
    const idx = CHESS_LESSONS.findIndex((item) => item.id === lessonId);
    return idx >= 0 ? idx : 0;
  }, [lessonId]);

  const [lessonIndex, setLessonIndex] = useState(initialIndex);
  const currentLesson = CHESS_LESSONS[lessonIndex];

  const [board, setBoard] = useState(() => ({ ...currentLesson.initialBoard }));
  const [pieces, setPieces] = useState(() => buildPieceRoster(currentLesson.initialBoard));
  const [capturedGhosts, setCapturedGhosts] = useState([]);
  const [lastMove, setLastMove] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [draggingSquare, setDraggingSquare] = useState(null);
  const [hoverSquare, setHoverSquare] = useState(null);
  const [feedback, setFeedback] = useState({ type: "idle", text: "" });
  const [showHint, setShowHint] = useState(false);
  const ghostTimersRef = useRef([]);
  const ghostSeqRef = useRef(0);

  useEffect(() => {
    const timers = ghostTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const legalMoves = useMemo(() => {
    if (!selectedSquare) return [];
    return getLegalMoves(board, selectedSquare);
  }, [board, selectedSquare]);

  const isCompleted = stepIndex >= currentLesson.steps.length;

  const resetToLesson = (lesson) => {
    ghostTimersRef.current.forEach((id) => window.clearTimeout(id));
    ghostTimersRef.current = [];
    setBoard({ ...lesson.initialBoard });
    setPieces(buildPieceRoster(lesson.initialBoard));
    setCapturedGhosts([]);
    setLastMove(null);
    setStepIndex(0);
    setSelectedSquare(null);
    setDraggingSquare(null);
    setHoverSquare(null);
    setFeedback({ type: "idle", text: "" });
    setShowHint(false);
  };

  const handleReset = () => {
    resetToLesson(currentLesson);
  };

  const attemptMove = (from, to) => {
    if (isCompleted || from === to) {
      setSelectedSquare(null);
      return;
    }

    const legal = getLegalMoves(board, from);
    if (!legal.includes(to)) {
      setFeedback({ type: "error", text: t("chess.illegalMove") });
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

    const capturedPiece = pieces.find((item) => item.square === to);
    if (capturedPiece) {
      ghostSeqRef.current += 1;
      const ghostId = `ghost-${ghostSeqRef.current}-${capturedPiece.id}`;
      setCapturedGhosts((prev) => [...prev, { ...capturedPiece, ghostId }]);
      const timerId = window.setTimeout(() => {
        setCapturedGhosts((prev) => prev.filter((item) => item.ghostId !== ghostId));
      }, 320);
      ghostTimersRef.current.push(timerId);
    }

    // Update piece roster preserving moved piece ID so CSS transform glides smoothly at 60 FPS.
    setPieces((prev) =>
      prev
        .filter((item) => item.square !== to)
        .map((item) => (item.square === from ? { ...item, square: to } : item)),
    );
    setBoard(applyMove(board, from, to));
    setLastMove({ from, to });
    setSelectedSquare(null);
    setDraggingSquare(null);
    setHoverSquare(null);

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
      setFeedback({ type: "error", text: t("chess.selectHighlighted") });
      setSelectedSquare(null);
    }
  };

  const handleNext = () => {
    if (lessonIndex < CHESS_LESSONS.length - 1) {
      const nextIdx = lessonIndex + 1;
      setLessonIndex(nextIdx);
      resetToLesson(CHESS_LESSONS[nextIdx]);
    }
    if (typeof onNextLesson === "function") {
      onNextLesson();
    }
  };

  return (
    <section className="chess-arena" aria-label={t("chess.boardAriaLabel")}>
      <div className="chess-arena-layout">
        <div className="chess-board-stage">
          <div className="chess-board-frame">
            <div className="chess-board" role="grid" aria-label={t("chess.gridAriaLabel")}>
              {RANKS.map((rank, rIdx) =>
                FILES.map((file, fIdx) => {
                  const square = `${file}${rank}`;
                  const isLight = (rIdx + fIdx) % 2 === 0;
                  const piece = board[square];
                  const isSelected = selectedSquare === square;
                  const isLegal = legalMoves.includes(square);
                  const isCapture = isLegal && Boolean(piece);
                  const isLastMove = lastMove && (lastMove.from === square || lastMove.to === square);
                  const isDragHover = draggingSquare && hoverSquare === square && isLegal;

                  const pieceLabel = piece
                    ? `${piece[0] === "w" ? "white" : "black"} ${PIECE_NAMES[piece[1].toLowerCase()] || piece[1]}`
                    : "";

                  return (
                    <button
                      key={square}
                      type="button"
                      className={[
                        "chess-square",
                        isLight ? "light" : "dark",
                        isSelected ? "selected" : "",
                        isLastMove ? "last-move" : "",
                        isLegal ? "legal" : "",
                        isCapture ? "capture" : "",
                        isDragHover ? "drag-hover" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      onClick={() => handleSquareClick(square)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (hoverSquare !== square) setHoverSquare(square);
                      }}
                      onDragLeave={() => {
                        if (hoverSquare === square) setHoverSquare(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const fromSq = e.dataTransfer.getData("text/plain") || draggingSquare;
                        setDraggingSquare(null);
                        setHoverSquare(null);
                        if (fromSq) attemptMove(fromSq, square);
                      }}
                      aria-label={piece ? `${square}: ${pieceLabel}` : square}
                    >
                      {fIdx === 0 && <span className="coord-rank" aria-hidden="true">{rank}</span>}
                      {rIdx === 7 && <span className="coord-file" aria-hidden="true">{file}</span>}
                    </button>
                  );
                }),
              )}

              {/* Animated piece overlay driven purely by GPU transforms */}
              <div className="chess-piece-layer" aria-hidden="true">
                {capturedGhosts.map((ghost) => {
                  const { fileIdx, rankIdx } = squareToGrid(ghost.square);
                  return (
                    <div
                      key={ghost.ghostId}
                      className="chess-piece-slot is-captured"
                      style={{
                        transform: `translate3d(${fileIdx * 100}%, ${rankIdx * 100}%, 0)`,
                      }}
                    >
                      <ChessPieceSvg piece={{ color: ghost.code[0], type: ghost.code[1].toLowerCase() }} />
                    </div>
                  );
                })}

                {pieces.map((item) => {
                  const { fileIdx, rankIdx } = squareToGrid(item.square);
                  const isWhite = item.code[0] === "w";
                  const isSelected = selectedSquare === item.square;
                  const isDragging = draggingSquare === item.square;
                  const isLastDest = lastMove?.to === item.square;

                  return (
                    <div
                      key={item.id}
                      className={[
                        "chess-piece-slot",
                        isWhite ? "is-draggable" : "",
                        isSelected ? "is-selected" : "",
                        isDragging ? "is-dragging" : "",
                        isLastDest ? "is-last-dest" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      style={{
                        transform: `translate3d(${fileIdx * 100}%, ${rankIdx * 100}%, 0)`,
                      }}
                      draggable={isWhite && !isCompleted}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", item.square);
                        e.dataTransfer.effectAllowed = "move";
                        setDraggingSquare(item.square);
                        setSelectedSquare(item.square);
                      }}
                      onDragEnd={() => {
                        setDraggingSquare(null);
                        setHoverSquare(null);
                      }}
                      onClick={() => handleSquareClick(item.square)}
                    >
                      <ChessPieceSvg piece={{ color: item.code[0], type: item.code[1].toLowerCase() }} />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <aside className="chess-panel">
          <div className="chess-panel-top">
            <span className="chess-lesson-badge">
              {t("chess.lessonProgress", { number: currentLesson.number, total: CHESS_LESSONS.length })}
            </span>
            <span className="chess-step-indicator">
              {Math.min(stepIndex, currentLesson.steps.length)}/{currentLesson.steps.length}
            </span>
          </div>

          <h3 className="chess-panel-title">
            {t(`chess.lessons.${currentLesson.id}.title`, { defaultValue: currentLesson.title })}
          </h3>

          <p className="chess-panel-instruction">
            {t(`chess.lessons.${currentLesson.id}.instruction`, { defaultValue: currentLesson.instruction })}
          </p>

          <div className="chess-step-bar" aria-hidden="true">
            <span
              style={{
                width: `${(Math.min(stepIndex, currentLesson.steps.length) / Math.max(1, currentLesson.steps.length)) * 100}%`,
              }}
            />
          </div>

          <div className="chess-turn-row">
            <span className={`chess-turn-dot${isCompleted ? " is-done" : ""}`} aria-hidden="true" />
            <span>{isCompleted ? t("chess.lessonCompleteShort") : t("chess.whiteToMove")}</span>
          </div>

          {feedback.text && (
            <div className={`chess-feedback ${feedback.type}`} role="status">
              <span className="chess-feedback-icon" aria-hidden="true">
                {feedback.type === "success" ? "✓" : "!"}
              </span>
              <span>{feedback.text}</span>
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
            <button
              type="button"
              className="chess-btn secondary"
              onClick={() => setShowHint((prev) => !prev)}
            >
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
        </aside>
      </div>
    </section>
  );
}
