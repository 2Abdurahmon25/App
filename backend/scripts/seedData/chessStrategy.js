import { buildCourse } from "./helpers.js";

const specs = [
  ["Chess Fundamentals: Rules & Checkmates", "beginner", "Piece movement, castling, en passant, and basic mates."],
  ["Chess Tactics: Forks, Pins & Skewers", "beginner", "Spot tactical motifs and win material cleanly."],
  ["Opening Principles & Center Control", "beginner", "Develop pieces, castle early, and avoid opening traps."],
  ["Middlegame Strategy & Pawn Structures", "intermediate", "Outposts, weak squares, and planning around pawn chains."],
  ["Endgame Mastery: King & Pawn Technique", "intermediate", "Opposition, key squares, and converting advantages."],
  ["Game Theory & Strategic Decision Making", "intermediate", "Dominant strategies, Nash equilibrium, and incentives."],
];

export const chessStrategyCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 63 + idx,
    category: "Chess & Strategy",
    difficulty,
    title,
    description,
    modules: [
      {
        title: "Core Patterns & Principles",
        lessons: [
          { title: "Recognizing Key Motifs", durationMinutes: 15 },
          { title: "Calculating Candidate Moves", durationMinutes: 18 },
        ],
      },
      {
        title: "Practical Positions",
        lessons: [
          { title: "Annotated Model Games", durationMinutes: 20 },
          { title: "Decision Checklists", durationMinutes: 15 },
        ],
      },
    ],
  }),
);
