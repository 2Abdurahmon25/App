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
    modules: idx === 0
      ? [
          {
            title: "Core Pieces & Movement",
            lessons: [
              { _id: "64c2c1000000000000000001", title: "Lesson 1: The Board & Pawns", durationMinutes: 15 },
              { _id: "64c2c1000000000000000002", title: "Lesson 2: Rooks & Bishops", durationMinutes: 15 },
              { _id: "64c2c1000000000000000003", title: "Lesson 3: The Queen", durationMinutes: 15 },
            ],
          },
          {
            title: "Tactics & Checkmates",
            lessons: [
              { _id: "64c2c1000000000000000004", title: "Lesson 4: The Knight", durationMinutes: 15 },
              { _id: "64c2c1000000000000000005", title: "Lesson 5: The King & Check", durationMinutes: 15 },
              { _id: "64c2c1000000000000000006", title: "Lesson 6: Simple Checkmates", durationMinutes: 18 },
            ],
          },
        ]
      : [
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
