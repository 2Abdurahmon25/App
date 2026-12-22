import assert from "node:assert/strict";
import { test } from "node:test";

const { publicQuiz } = await import("../services/learningSanitizers.js");

const quiz = {
  _id: "quiz-1",
  title: "Math Quiz",
  course: "course-1",
  questions: [
    {
      _id: "q1",
      text: "What is 2+2?",
      type: "multiple_choice",
      options: [
        { _id: "o1", text: "3" },
        { _id: "o2", text: "4" },
        { _id: "o3", text: "5" },
      ],
      correctAnswerIndex: 1,
      explanation: "2+2 equals 4",
    },
    {
      _id: "q2",
      text: "Is JavaScript a programming language?",
      type: "boolean",
      options: [
        { _id: "o4", text: "True" },
        { _id: "o5", text: "False" },
      ],
      correctBooleanAnswer: true,
      explanation: "Yes, JavaScript is a programming language.",
    },
    {
      _id: "q3",
      text: "What is the capital of France?",
      type: "short_answer",
      correctAnswerIndex: 0,
    },
  ],
};

test("publicQuiz removes correctAnswerIndex from questions", () => {
  const result = publicQuiz(quiz);
  assert.strictEqual(result.questions[0].correctAnswerIndex, undefined);
  assert.strictEqual(result.questions[1].correctAnswerIndex, undefined);
  assert.strictEqual(result.questions[2].correctAnswerIndex, undefined);
});

test("publicQuiz removes correctBooleanAnswer from questions", () => {
  const result = publicQuiz(quiz);
  assert.strictEqual(result.questions[0].correctBooleanAnswer, undefined);
  assert.strictEqual(result.questions[1].correctBooleanAnswer, undefined);
  assert.strictEqual(result.questions[2].correctBooleanAnswer, undefined);
});

test("publicQuiz removes explanation from questions", () => {
  const result = publicQuiz(quiz);
  assert.strictEqual(result.questions[0].explanation, undefined);
  assert.strictEqual(result.questions[1].explanation, undefined);
  assert.strictEqual(result.questions[2].explanation, undefined);
});

test("publicQuiz keeps only text and _id in options", () => {
  const result = publicQuiz(quiz);
  assert.deepEqual(result.questions[0].options, [
    { _id: "o1", text: "3" },
    { _id: "o2", text: "4" },
    { _id: "o3", text: "5" },
  ]);
});

test("publicQuiz preserves question text and type", () => {
  const result = publicQuiz(quiz);
  assert.strictEqual(result.questions[0].text, "What is 2+2?");
  assert.strictEqual(result.questions[0].type, "multiple_choice");
  assert.strictEqual(result.questions[1].text, "Is JavaScript a programming language?");
  assert.strictEqual(result.questions[1].type, "boolean");
});

test("publicQuiz preserves question _id", () => {
  const result = publicQuiz(quiz);
  assert.strictEqual(result.questions[0]._id, "q1");
  assert.strictEqual(result.questions[1]._id, "q2");
  assert.strictEqual(result.questions[2]._id, "q3");
});

test("publicQuiz handles quiz with no questions", () => {
  const result = publicQuiz({ _id: "quiz-2", title: "Empty Quiz" });
  assert.deepEqual(result.questions, []);
});

test("publicQuiz handles quiz with null questions", () => {
  const result = publicQuiz({ _id: "quiz-3", title: "Null Questions", questions: null });
  assert.deepEqual(result.questions, []);
});

test("publicQuiz handles Mongoose document with toObject", () => {
  const mongooseDoc = {
    toObject: () => ({ ...quiz }),
  };
  const result = publicQuiz(mongooseDoc);
  assert.strictEqual(result.questions[0].correctAnswerIndex, undefined);
});

test("publicQuiz does not mutate the original quiz", () => {
  const original = JSON.parse(JSON.stringify(quiz));
  publicQuiz(quiz);
  assert.deepEqual(quiz, original);
});
