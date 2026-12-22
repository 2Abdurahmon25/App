// Pure chess-lesson logic shared by the interactive board and its tests.
export const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
export const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"];

export const PIECE_SYMBOLS = {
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

export const CHESS_LESSONS = [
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

export function toCoords(square) {
  return {
    file: FILES.indexOf(square[0]),
    rank: RANKS.indexOf(square[1]),
  };
}

export function toSquare(file, rank) {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${RANKS[rank]}`;
}

export function isSquareAttacked(board, targetSquare, byColor) {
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

export function getLegalMoves(board, square) {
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
    const nextBoard = applyMove(board, square, dest);
    const kingSquare = Object.keys(nextBoard).find((s) => nextBoard[s] === `${color}K`);
    if (!kingSquare) return true;
    return !isSquareAttacked(nextBoard, kingSquare, enemy);
  });
}

export function applyMove(board, from, to) {
  const nextBoard = { ...board };
  let movedPiece = nextBoard[from];
  delete nextBoard[from];
  if (movedPiece === "wP" && to[1] === "8") movedPiece = "wQ";
  if (movedPiece === "bP" && to[1] === "1") movedPiece = "bQ";
  nextBoard[to] = movedPiece;
  return nextBoard;
}
