import { useMemo, useState } from "react";
import "./ChessLessonBoard.css";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"];

const PIECE_SYMBOLS = {
  wK: "♔",
  wQ: "♕",
  wR: "♖",
  wB: "♗",
  wN: "♘",
  wP: "♙",
  bK: "♚",
  bQ: "♛",
  bR: "♜",
  bB: "♝",
  bN: "♞",
  bP: "♟",
};

const CHESS_LESSONS = [
  {
    id: "64c2c1000000000000000001",
    number: 1,
    title: "Lesson 1: The Board & Pawns",
    instruction: "Move the white pawn on e2 forward 2 squares to e4, then capture the black pawn on d5.",
    hint: "Click the white pawn on e2 and move it to e4. Next, click e4 and capture diagonally on d5.",
    initialBoard: {
      e1: "wK",
      e2: "wP",
      d5: "bP",
      e8: "bK",
    },
    steps: [
      { from: "e2", to: "e4" },
      { from: "e4", to: "d5" },
    ],
  },
  {
    id: "64c2c1000000000000000002",
    number: 2,
    title: "Lesson 2: Rooks & Bishops",
    instruction: "Capture the black pawn on a7 with your rook (a1), then capture the black knight on g5 with your bishop (c1).",
    hint: "Rooks move in straight lines (a1 → a7). Bishops move diagonally (c1 → g5).",
    initialBoard: {
      e1: "wK",
      a1: "wR",
      c1: "wB",
      a7: "bP",
      g5: "bN",
      e8: "bK",
    },
    steps: [
      { from: "a1", to: "a7" },
      { from: "c1", to: "g5" },
    ],
  },
  {
    id: "64c2c1000000000000000003",
    number: 3,
    title: "Lesson 3: The Queen",
    instruction: "Use your queen on d1 to capture the unprotected black knight on h5 in one move.",
    hint: "The queen moves diagonally just like a bishop: d1 → h5.",
    initialBoard: {
      e1: "wK",
      d1: "wQ",
      h5: "bN",
      e8: "bK",
    },
    steps: [{ from: "d1", to: "h5" }],
  },
  {
    id: "64c2c1000000000000000004",
    number: 4,
    title: "Lesson 4: The Knight",
    instruction: "Hop over the pawns with your knight on f3 to capture the black rook on e5.",
    hint: "Knights move in an L-shape (2 squares + 1 square) and can jump over any piece: f3 → e5.",
    initialBoard: {
      e1: "wK",
      f3: "wN",
      e4: "wP",
      f4: "wP",
      g4: "bP",
      e5: "bR",
      e8: "bK",
    },
    steps: [{ from: "f3", to: "e5" }],
  },
  {
    id: "64c2c1000000000000000005",
    number: 5,
    title: "Lesson 5: The King & Check",
    instruction: "Your king on e1 is in check from the black rook on e8! Move your king to a safe square.",
    hint: "The e-file is attacked by the rook on e8. Move your king to d1 or f1.",
    initialBoard: {
      e1: "wK",
      e8: "bR",
      a8: "bK",
    },
    steps: [{ from: "e1", anyOf: ["d1", "f1"] }],
  },
  {
    id: "64c2c1000000000000000006",
    number: 6,
    title: "Lesson 6: Simple Checkmates",
    instruction: "Deliver a back-rank checkmate in one move with your rook on a1!",
    hint: "The black king on g8 is trapped behind its own pawns. Move your rook to a8.",
    initialBoard: {
      e1: "wK",
      a1: "wR",
      g8: "bK",
      f7: "bP",
      g7: "bP",
      h7: "bP",
    },
    steps: [{ from: "a1", to: "a8" }],
  },
];

function toCoords(square) {
  return {
    file: FILES.indexOf(square[0]),
    rank: RANKS.indexOf(square[1]),
  };
}

function toSquare(file, rank) {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${RANKS[rank]}`;
}

function isSquareAttacked(board, targetSquare, byColor) {
  const { file: tf, rank: tr } = toCoords(targetSquare);

  for (const [sq, piece] of Object.entries(board)) {
    if (!piece || piece[0] !== byColor) continue;
    const type = piece[1];
    const { file: sf, rank: sr } = toCoords(sq);
    const df = tf - sf;
    const dr = tr - sr;

    if (type === "P") {
      const dir = byColor === "w" ? -1 : 1;
      if (dr === dir && Math.abs(df) === 1) return true;
    } else if (type === "N") {
      if ((Math.abs(df) === 2 && Math.abs(dr) === 1) || (Math.abs(df) === 1 && Math.abs(dr) === 2)) {
        return true;
      }
    } else if (type === "K") {
      if (Math.max(Math.abs(df), Math.abs(dr)) === 1) return true;
    } else {
      const isStraight = df === 0 || dr === 0;
      const isDiag = Math.abs(df) === Math.abs(dr);
      if (
        (type === "R" && isStraight) ||
        (type === "B" && isDiag) ||
        (type === "Q" && (isStraight || isDiag))
      ) {
        const stepF = Math.sign(df);
        const stepR = Math.sign(dr);
        let cf = sf + stepF;
        let cr = sr + stepR;
        let blocked = false;
        while (cf !== tf || cr !== tr) {
          if (board[toSquare(cf, cr)]) {
            blocked = true;
            break;
          }
          cf += stepF;
          cr += stepR;
        }
        if (!blocked) return true;
      }
    }
  }
  return false;
}

function getLegalMoves(board, square) {
  const piece = board[square];
  if (!piece) return [];
  const color = piece[0];
  const enemy = color === "w" ? "b" : "w";
  const type = piece[1];
  const { file, rank } = toCoords(square);
  const candidates = [];

  const addSlide = (directions) => {
    for (const [df, dr] of directions) {
      let cf = file + df;
      let cr = rank + dr;
      while (cf >= 0 && cf <= 7 && cr >= 0 && cr <= 7) {
        const sq = toSquare(cf, cr);
        const occupant = board[sq];
        if (!occupant) {
          candidates.push(sq);
        } else {
          if (occupant[0] === enemy) candidates.push(sq);
          break;
        }
        cf += df;
        cr += dr;
      }
    }
  };

  if (type === "P") {
    const dir = color === "w" ? -1 : 1;
    const startRank = color === "w" ? 6 : 1;
    const oneStep = toSquare(file, rank + dir);
    if (oneStep && !board[oneStep]) {
      candidates.push(oneStep);
      const twoStep = toSquare(file, rank + 2 * dir);
      if (rank === startRank && twoStep && !board[twoStep]) {
        candidates.push(twoStep);
      }
    }
    for (const df of [-1, 1]) {
      const cap = toSquare(file + df, rank + dir);
      if (cap && board[cap] && board[cap][0] === enemy) {
        candidates.push(cap);
      }
    }
  } else if (type === "N") {
    for (const [df, dr] of [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ]) {
      const sq = toSquare(file + df, rank + dr);
      if (sq && (!board[sq] || board[sq][0] === enemy)) {
        candidates.push(sq);
      }
    }
  } else if (type === "B") {
    addSlide([[-1, -1], [-1, 1], [1, -1], [1, 1]]);
  } else if (type === "R") {
    addSlide([[-1, 0], [1, 0], [0, -1], [0, 1]]);
  } else if (type === "Q") {
    addSlide([
      [-1, -1], [-1, 1], [1, -1], [1, 1],
      [-1, 0], [1, 0], [0, -1], [0, 1],
    ]);
  } else if (type === "K") {
    for (let df = -1; df <= 1; df += 1) {
      for (let dr = -1; dr <= 1; dr += 1) {
        if (df === 0 && dr === 0) continue;
        const sq = toSquare(file + df, rank + dr);
        if (sq && (!board[sq] || board[sq][0] === enemy)) {
          candidates.push(sq);
        }
      }
    }
  }

  // Filter out moves that leave own king in check
  return candidates.filter((dest) => {
    const nextBoard = { ...board };
    delete nextBoard[square];
    nextBoard[dest] = piece;
    const kingSquare = Object.keys(nextBoard).find((s) => nextBoard[s] === `${color}K`);
    if (!kingSquare) return true;
    return !isSquareAttacked(nextBoard, kingSquare, enemy);
  });
}

export default function ChessLessonBoard({ lessonId, onNextLesson }) {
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
      setFeedback({ type: "error", text: "Not quite! Try again or click Hint." });
      setSelectedSquare(null);
      return;
    }

    const nextBoard = { ...board };
    let movedPiece = nextBoard[from];
    delete nextBoard[from];
    // Pawn promotion on back rank
    if (movedPiece === "wP" && to[1] === "8") movedPiece = "wQ";
    if (movedPiece === "bP" && to[1] === "1") movedPiece = "bQ";
    nextBoard[to] = movedPiece;

    setBoard(nextBoard);
    setSelectedSquare(null);
    const nextStep = stepIndex + 1;
    setStepIndex(nextStep);
    setFeedback({
      type: "success",
      text: nextStep >= currentLesson.steps.length ? "Correct! Lesson complete." : "Correct! Now make the next move.",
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
            Lesson {currentLesson.number} of {CHESS_LESSONS.length}
          </span>
          <h2>{currentLesson.title}</h2>
          <p className="chess-lesson-instruction">{currentLesson.instruction}</p>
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
                      {PIECE_SYMBOLS[piece]}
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
          <strong>Hint:</strong> {currentLesson.hint}
        </div>
      )}

      <div className="chess-controls">
        <button type="button" className="chess-btn secondary" onClick={handleReset}>
          Reset Lesson
        </button>
        <button type="button" className="chess-btn secondary" onClick={() => setShowHint((prev) => !prev)}>
          {showHint ? "Hide Hint" : "Hint"}
        </button>
        <button
          type="button"
          className="chess-btn primary"
          onClick={handleNext}
          disabled={!isCompleted}
        >
          {lessonIndex < CHESS_LESSONS.length - 1 ? "Next Lesson" : "Finish Course"}
        </button>
      </div>
    </section>
  );
}
