import { buildCourse } from "./helpers.js";

const specs = [
  ["Chess Fundamentals: Rules & Checkmates", "beginner", "Piece movement, castling, en passant, and basic mates."],
  ["Chess Tactics: Forks, Pins & Skewers", "beginner", "Spot tactical motifs and win material cleanly."],
  ["Opening Principles & Center Control", "beginner", "Develop pieces, castle early, and avoid opening traps."],
  ["Middlegame Strategy & Pawn Structures", "intermediate", "Outposts, weak squares, and planning around pawn chains."],
  ["Endgame Mastery: King & Pawn Technique", "intermediate", "Opposition, key squares, and converting advantages."],
  ["Game Theory & Strategic Decision Making", "intermediate", "Dominant strategies, Nash equilibrium, and incentives."],
];

const flagshipQuizzes = {
  0: [
    {
      text: "Which piece can jump over other pieces on the chessboard?",
      hint: "It moves in an L-shape.",
      explanation: "The knight is the only piece that can leap over friendly or enemy pieces.",
      options: [
        { text: "Knight", isCorrect: true },
        { text: "Bishop", isCorrect: false },
        { text: "Rook", isCorrect: false },
      ],
    },
    {
      text: "What is the only piece that can never be captured?",
      hint: "The game ends in checkmate when it cannot escape attack.",
      explanation: "The king is checkmated rather than captured.",
      options: [
        { text: "King", isCorrect: true },
        { text: "Queen", isCorrect: false },
        { text: "Pawn", isCorrect: false },
      ],
    },
    {
      text: "When a pawn reaches the eighth rank, what must it do?",
      hint: "It transforms into a stronger piece.",
      explanation: "A pawn reaching the back rank promotes to a queen, rook, bishop, or knight.",
      options: [
        { text: "Promote to a queen, rook, bishop, or knight", isCorrect: true },
        { text: "Return to its starting square", isCorrect: false },
        { text: "Stay a pawn forever", isCorrect: false },
      ],
    },
  ],
  1: [
    {
      text: "What is a 'fork' in chess tactics?",
      hint: "One piece attacks two or more targets at the same time.",
      explanation: "A fork attacks two or more enemy pieces simultaneously.",
      options: [
        { text: "One piece attacking two or more enemy pieces at once", isCorrect: true },
        { text: "Trading queens on move 5", isCorrect: false },
        { text: "Castling on the kingside", isCorrect: false },
      ],
    },
    {
      text: "In a 'pin', why can't the pinned piece move?",
      hint: "A more valuable piece (or the king) sits behind it.",
      explanation: "Moving a pinned piece would expose a more valuable piece or the king.",
      options: [
        { text: "Moving it would expose a more valuable piece or the king", isCorrect: true },
        { text: "It is blocked by its own pawn", isCorrect: false },
        { text: "It has already moved twice", isCorrect: false },
      ],
    },
    {
      text: "How does a 'skewer' differ from a pin?",
      hint: "The more valuable piece is in front.",
      explanation: "In a skewer, the higher-value piece is attacked first and must move, exposing the piece behind it.",
      options: [
        { text: "The more valuable piece is in front and must move", isCorrect: true },
        { text: "Only knights can execute a skewer", isCorrect: false },
        { text: "It happens only in the opening", isCorrect: false },
      ],
    },
  ],
  2: [
    {
      text: "Which squares form the 'center' of the chessboard?",
      hint: "Think of the four middle squares.",
      explanation: "e4, d4, e5, and d5 are the four central squares.",
      options: [
        { text: "e4, d4, e5, and d5", isCorrect: true },
        { text: "a1, h1, a8, and h8", isCorrect: false },
        { text: "a4, h4, a5, and h5", isCorrect: false },
      ],
    },
    {
      text: "Why should you castle early in the opening?",
      hint: "It protects one piece and activates another.",
      explanation: "Castling tucks the king to safety and brings the rook toward the center.",
      options: [
        { text: "To safeguard the king and connect the rooks", isCorrect: true },
        { text: "To win a pawn immediately", isCorrect: false },
        { text: "To push flank pawns faster", isCorrect: false },
      ],
    },
    {
      text: "Which opening habit is usually a mistake for beginners?",
      hint: "Moving the same piece repeatedly wastes time.",
      explanation: "Moving the same piece multiple times in the opening loses development tempo.",
      options: [
        { text: "Moving the same piece many times before developing others", isCorrect: true },
        { text: "Developing knights before rooks", isCorrect: false },
        { text: "Controlling the center with pawns", isCorrect: false },
      ],
    },
  ],
  3: [
    {
      text: "What is an 'outpost' in chess strategy?",
      hint: "A safe square for a minor piece, often a knight.",
      explanation: "An outpost is a square protected by a pawn that cannot be attacked by enemy pawns.",
      options: [
        { text: "A square supported by a pawn that enemy pawns cannot attack", isCorrect: true },
        { text: "A pawn on the back rank", isCorrect: false },
        { text: "An undefended rook on the 7th rank", isCorrect: false },
      ],
    },
    {
      text: "What is a 'backward pawn'?",
      hint: "It lags behind its neighbors and cannot safely advance.",
      explanation: "A backward pawn has fallen behind adjacent pawns and its advance square is controlled by the opponent.",
      options: [
        { text: "A pawn behind its neighbors whose advance is controlled", isCorrect: true },
        { text: "A passed pawn on the 7th rank", isCorrect: false },
        { text: "A pawn that just captured en passant", isCorrect: false },
      ],
    },
    {
      text: "Which piece is usually strongest on an open file?",
      hint: "It moves straight along files and ranks.",
      explanation: "Rooks thrive on open files where no pawns block their path.",
      options: [
        { text: "Rook", isCorrect: true },
        { text: "Knight", isCorrect: false },
        { text: "Bishop", isCorrect: false },
      ],
    },
  ],
};

export const chessStrategyCourses = specs.map(([title, difficulty, description], idx) =>
  buildCourse({
    courseIndex: 63 + idx,
    category: "Chess & Strategy",
    difficulty,
    title,
    description,
    quizQuestions: flagshipQuizzes[idx] || [],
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
