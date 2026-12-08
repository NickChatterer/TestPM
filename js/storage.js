import { calculate } from './scoring.js';

export const KEY = 'pm-assessment:attempt';
const schemaVersion = 1;
export const fresh = quiz => ({
  schemaVersion, quizVersion: quiz.quizVersion, status: 'in_progress', page: 0, answers: {}
});

export function restore(raw, quiz) {
  if (raw === null) return null;
  const state = JSON.parse(raw);
  if (!state || typeof state !== 'object') throw new Error('Сохранённая попытка повреждена.');
  if (state.schemaVersion !== schemaVersion || state.quizVersion !== quiz.quizVersion) {
    throw new Error('Сохранённая попытка несовместима с текущей версией теста.');
  }
  const damaged = () => { throw new Error('Сохранённая попытка повреждена.'); };
  if (!['completed', 'in_progress'].includes(state.status) || !Number.isInteger(state.page) ||
      state.page < 0 || state.page > 4 || !state.answers || typeof state.answers !== 'object' ||
      Array.isArray(state.answers)) damaged();
  for (const [id, options] of Object.entries(state.answers)) {
    const q = quiz.questions.find(question => question.id === id);
    if (!q || !Array.isArray(options) || new Set(options).size !== options.length ||
        (q.type === 'single' && options.length > 1) ||
        !options.every(option => q.options.some(candidate => candidate.id === option))) damaged();
  }
  if (state.status === 'completed') {
    const date = Date.parse(state.completedAt);
    if (!Number.isFinite(date) || new Date(date).toISOString() !== state.completedAt) damaged();
    state.result = calculate(quiz, state.answers);
  }
  return state;
}

export function finish(state, quiz) {
  const answers = Object.fromEntries(Object.entries(state.answers).map(([id, options]) => [id, [...options]]));
  return { ...state, answers, status: 'completed', completedAt: new Date().toISOString(),
    result: calculate(quiz, answers) };
}
