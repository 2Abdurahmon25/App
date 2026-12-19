export function publicQuiz(quiz) {
  const value = typeof quiz.toObject === "function" ? quiz.toObject() : { ...quiz };
  value.questions = (value.questions || []).map((question) => {
    const safe = { ...question };
    delete safe.correctAnswerIndex;
    delete safe.correctBooleanAnswer;
    delete safe.explanation;
    if (Array.isArray(safe.options)) {
      safe.options = safe.options.map(({ text, _id }) => ({ text, _id }));
    }
    return safe;
  });
  return value;
}
