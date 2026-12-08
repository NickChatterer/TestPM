export const STATUS = [
  'Стоит закрепить пройденный материал', 'Хороший результат',
  'Отлично справился', 'Гений проектного управления'
];
export const CATEGORIES = ['Приоритетное повторение', 'Дополнительное закрепление', 'Сильная сторона'];
export const LABELS = { correct: 'Верно', partial: 'Частично верно', wrong: 'Неверно', skipped: 'Пропущен' };
const epsilon = 1e-9;
const thresholds = [50, 75, 90];

export function level(percent) {
  return thresholds.filter(boundary => percent + epsilon >= boundary).length;
}

const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
export const format = value => number.format(value);
export function percentage(value, boundaries = thresholds) {
  const rounded = Number(value.toFixed(2));
  const crossed = boundaries.find(boundary => value + epsilon < boundary && rounded >= boundary);
  return crossed === undefined ? format(value) + '%' : 'менее ' + crossed + '%';
}

export function grade(question, response = []) {
  const selected = [...new Set(response)].filter(id => question.options.some(option => option.id === id));
  const keys = question.correctOptionIds;
  const correct = selected.filter(id => keys.includes(id)).length;
  const wrong = selected.length - correct;
  const exact = correct === keys.length && wrong === 0;
  const score = question.type === 'single' ? (exact ? 2 : 0) : 2 * Math.max(0, (correct - wrong) / keys.length);
  const status = exact ? 'correct' : score > 0 ? 'partial' : selected.length ? 'wrong' : 'skipped';
  return { selected, score, status };
}

export function calculate(quiz, answers) {
  const counts = { correct: 0, partial: 0, wrong: 0, skipped: 0 };
  const rows = quiz.questions.map((question, index) => {
    const result = grade(question, Object.hasOwn(answers, question.id) ? answers[question.id] : []);
    counts[result.status]++;
    return { question, number: index + 1, ...result };
  });
  const score = rows.reduce((sum, row) => sum + row.score, 0);
  const topics = quiz.topics.map(topic => {
    const matches = rows.filter(row => row.question.topicId === topic.id);
    const maximum = matches.length * 2;
    const earned = matches.reduce((sum, row) => sum + row.score, 0);
    const percent = earned / maximum * 100;
    return { ...topic, maximum, earned, percent, category: Math.min(level(percent), 2) };
  });
  return { rows, counts, topics, score, percent: score };
}

export const filterRows = (rows, filter) => rows.filter(row =>
  filter === 'all' || (filter === 'correct' ? row.status === 'correct' : row.status !== 'correct'));

export function recommendations(topics, category) {
  const direction = category === 2 ? -1 : 1;
  return topics.filter(topic => topic.category === category).sort((a, b) =>
    Math.abs(a.percent - b.percent) <= epsilon ? 0 : direction * (a.percent - b.percent));
}
