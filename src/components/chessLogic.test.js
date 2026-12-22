import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  CHESS_LESSONS,
  FILES,
  PIECE_SYMBOLS,
  RANKS,
  applyMove,
  getLegalMoves,
  isSquareAttacked,
  toCoords,
  toSquare,
} from "./chessLogic.js";

test("board coordinates round-trip and reject out-of-range squares", () => {
  assert.equal(FILES.length, 8);
  assert.equal(RANKS.length, 8);
  for (const file of FILES) {
    for (const rank of RANKS) {
      const coords = toCoords(`${file}${rank}`);
      assert.equal(toSquare(coords.file, coords.rank), `${file}${rank}`);
    }
  }
  assert.equal(toSquare(-1, 0), null);
  assert.equal(toSquare(8, 0), null);
  assert.equal(toSquare(0, -1), null);
  assert.equal(toSquare(0, 8), null);
});

test("every piece has a display symbol", () => {
  for (const code of ["wK", "wQ", "wR", "wB", "wN", "wP", "bK", "bQ", "bR", "bB", "bN", "bP"]) {
    assert.equal(typeof PIECE_SYMBOLS[code], "string");
    assert.ok(PIECE_SYMBOLS[code].length > 0);
  }
});

test("empty squares have no legal moves", () => {
  assert.deepEqual(getLegalMoves({}, "e4"), []);
});

test("pawns move forward, double-step only from their start rank, and capture diagonally", () => {
  const board = { e2: "wP", e7: "bP", d3: "bP", f2: "wP", a1: "wK", h8: "bK" };
  const moves = getLegalMoves(board, "e2");
  assert.ok(moves.includes("e3"));
  assert.ok(moves.includes("e4"), "white pawn may double-step from e2");
  assert.ok(moves.includes("d3"), "white pawn may capture diagonally");

  const blackMoves = getLegalMoves(board, "e7");
  assert.ok(blackMoves.includes("e6"));
  assert.ok(blackMoves.includes("e5"), "black pawn may double-step from e7");

  const advanced = { e3: "wP", e6: "bP", a1: "wK", h8: "bK" };
  assert.ok(!getLegalMoves(advanced, "e3").includes("e5"), "no double-step after leaving the start rank");
  assert.ok(!getLegalMoves(advanced, "e6").includes("e4"), "no double-step after leaving the start rank");

  const blocked = { e2: "wP", e3: "wP", a1: "wK", h8: "bK" };
  assert.deepEqual(getLegalMoves(blocked, "e2"), []);
});

test("pawn attacks are directional", () => {
  assert.equal(isSquareAttacked({ e2: "wP" }, "d3", "w"), true);
  assert.equal(isSquareAttacked({ e2: "wP" }, "f3", "w"), true);
  assert.equal(isSquareAttacked({ e2: "wP" }, "e3", "w"), false);
  assert.equal(isSquareAttacked({ d5: "bP" }, "e4", "b"), true);
  assert.equal(isSquareAttacked({ d5: "bP" }, "e6", "b"), false);
});

test("knights jump over pieces on L-shaped paths", () => {
  const board = { b1: "wN", a2: "wP", c2: "wP", d2: "bN", d3: "bP" };
  const moves = getLegalMoves(board, "b1");
  assert.ok(moves.includes("a3"));
  assert.ok(moves.includes("c3"));
  assert.ok(moves.includes("d2"), "knight may capture the enemy on d2");
  assert.ok(!moves.includes("d3"), "knight cannot land on its own colour");

  assert.equal(isSquareAttacked({ b1: "wN" }, "c3", "w"), true);
  assert.equal(isSquareAttacked({ b1: "wN" }, "c4", "w"), false);
});

test("sliding pieces stop at blockers and can capture enemies", () => {
  const rook = { a1: "wR", a4: "wP", d1: "bN", a8: "bK" };
  const rookMoves = getLegalMoves(rook, "a1");
  assert.ok(!rookMoves.includes("a4"), "blocked by own pawn");
  assert.ok(!rookMoves.includes("a5"), "cannot slide past own pawn");
  assert.ok(rookMoves.includes("d1"), "may capture enemy piece");

  const bishop = { c1: "wB", e3: "wP", g5: "bN" };
  assert.ok(!getLegalMoves(bishop, "c1").includes("g5"), "blocked before reaching g5");

  const queen = { d1: "wQ", h5: "bN" };
  assert.ok(getLegalMoves(queen, "d1").includes("h5"));
  assert.equal(isSquareAttacked({ a1: "wR", a4: "wP" }, "a8", "w"), false);
  assert.equal(isSquareAttacked({ a1: "wR" }, "a8", "w"), true);
  assert.equal(isSquareAttacked({ d1: "wQ", e2: "wP" }, "h5", "w"), false);
});

test("kings move one square but never into an attacked square", () => {
  const board = { e1: "wK", e8: "bR", a8: "bK" };
  const moves = getLegalMoves(board, "e1");
  assert.ok(moves.includes("d1"));
  assert.ok(moves.includes("f1"));
  assert.ok(moves.includes("d2"));
  assert.ok(!moves.includes("e2"), "e2 is still attacked by the rook on e8");
  assert.ok(moves.includes("f2"), "f2 is off the attacked e-file and therefore safe");
  assert.equal(isSquareAttacked({ e1: "wK" }, "d2", "w"), true);
  assert.equal(isSquareAttacked({ e1: "wK" }, "d3", "w"), false);
});

test("applyMove moves pieces and promotes pawns on the back rank", () => {
  const board = { e2: "wP", d5: "bP", e1: "wK", e8: "bK" };
  const moved = applyMove(board, "e2", "e4");
  assert.equal(moved.e4, "wP");
  assert.equal(moved.e2, undefined);
  assert.equal(board.e2, "wP", "original board is not mutated");

  const promotedWhite = applyMove({ e7: "wP" }, "e7", "e8");
  assert.equal(promotedWhite.e8, "wQ");
  const promotedBlack = applyMove({ e2: "bP" }, "e2", "e1");
  assert.equal(promotedBlack.e1, "bQ");
});

test("chess lessons are uniquely identified for the learning workspace", () => {
  assert.equal(CHESS_LESSONS.length, 6);
  assert.equal(new Set(CHESS_LESSONS.map((lesson) => lesson.id)).size, 6);
  assert.deepEqual(
    CHESS_LESSONS.map((lesson) => lesson.number),
    [1, 2, 3, 4, 5, 6],
  );
  for (const lesson of CHESS_LESSONS) {
    assert.match(lesson.id, /^64c2c100/, "LearningWorkspace detects the board by this id prefix");
    assert.ok(lesson.instruction && lesson.hint && lesson.title);
    assert.ok(lesson.steps.length > 0);
  }

  // The workspace integration relies on this prefix to render the board.
  const workspace = readFileSync(new URL("../../src/pages/LearningWorkspace.jsx", import.meta.url), "utf8");
  assert.match(workspace, /startsWith\("64c2c100"\)/);
});

test("each lesson has exactly one king per side", () => {
  for (const lesson of CHESS_LESSONS) {
    const pieces = Object.values(lesson.initialBoard);
    assert.equal(pieces.filter((piece) => piece === "wK").length, 1, lesson.title);
    assert.equal(pieces.filter((piece) => piece === "bK").length, 1, lesson.title);
  }
});

test("every scripted lesson step is a legal move and leaves the white king safe", () => {
  for (const lesson of CHESS_LESSONS) {
    let board = { ...lesson.initialBoard };
    for (const [stepIndex, step] of lesson.steps.entries()) {
      const legal = getLegalMoves(board, step.from);
      const expectedDestinations = step.anyOf || [step.to];
      for (const destination of expectedDestinations) {
        assert.ok(
          legal.includes(destination),
          `${lesson.title} step ${stepIndex + 1}: ${step.from}->${destination} should be legal`,
        );
      }

      const chosen = expectedDestinations.find((destination) => legal.includes(destination));
      assert.ok(chosen, `${lesson.title} step ${stepIndex + 1} has no playable destination`);
      board = applyMove(board, step.from, chosen);
      const whiteKing = Object.keys(board).find((square) => board[square] === "wK");
      assert.ok(whiteKing, `${lesson.title}: white king must remain on the board`);
      assert.equal(
        isSquareAttacked(board, whiteKing, "b"),
        false,
        `${lesson.title}: white king must not be left in check`,
      );
    }
  }
});

test("seeded chess course lessons match the interactive lesson ids", () => {
  const seed = readFileSync(new URL("../../backend/scripts/seedData/chessStrategy.js", import.meta.url), "utf8");
  for (const lesson of CHESS_LESSONS) {
    assert.ok(seed.includes(`_id: "${lesson.id}"`), `chessStrategy.js is missing lesson ${lesson.id}`);
    assert.ok(seed.includes(lesson.title), `chessStrategy.js is missing title ${lesson.title}`);
  }
  assert.match(seed, /Chess Fundamentals: Rules & Checkmates/);
  assert.match(seed, /category: "Chess & Strategy"/);
});
