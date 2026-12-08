import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { calculate, filterRows, format, grade, level, percentage, recommendations } from '../js/scoring.js';
import { finish, fresh, restore } from '../js/storage.js';
import { validateQuiz } from '../js/validation.js';

const quiz = JSON.parse(readFileSync(new URL('../data/questions.json', import.meta.url), 'utf8'));
const question = (type, keys, options) => ({
  type, correctOptionIds: [...keys], options: [...options].map(id => ({ id }))
});

test('single: точный, неверный и пропущенный ответ', () => {
  const single = question('single', 'A', 'AB');
  assert.equal(grade(single, ['A']).score, 2);
  assert.equal(grade(single, ['B']).status, 'wrong');
  assert.equal(grade(single, []).status, 'skipped');
  assert.equal(grade(single, ['A', 'B']).score, 0);
});

test('AC-10–12: несколько ответов при T=2, включая выбор всех', () => {
  const multi = question('multiple', 'AB', 'ABCD');
  for (const [response, expected] of [['A', 1], ['ABC', 1], ['AC', 0], ['ABCD', 0], ['BA', 2]]) {
    assert.equal(grade(multi, [...response]).score, expected);
  }
});

test('AC-13–14: T=3, выбор всех, дубли и неизвестные ID', () => {
  const multi = question('multiple', 'ABC', 'ABCD');
  assert.equal(grade(multi, ['A', 'B']).score, 4 / 3);
  assert.equal(grade(multi, ['A', 'B', 'D']).score, 2 / 3);
  assert.deepEqual(grade(multi, [...'ABCD']), { selected: [...'ABCD'], score: 4 / 3, status: 'partial' });
  assert.deepEqual(grade(multi, ['A', 'A', '?']), { selected: ['A'], score: 2 / 3, status: 'partial' });
  assert.equal(grade(multi, ['?']).status, 'skipped');
});

test('AC-15: пороги и отображение без перехода через границу', () => {
  assert.deepEqual([0, 49.99, 50, 74.99, 75, 89.99, 90, 100].map(level), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.equal(level(75 - 1e-12), 2);
  assert.equal(percentage(49.999), 'менее 50%');
  assert.equal(percentage(74.999), 'менее 75%');
  assert.equal(percentage(89.999), 'менее 90%');
  assert.equal(percentage(89.999, [50, 75]), '90%');
  assert.equal(format(4 / 3), '1,33');
  assert.equal(format(2), '2');
});

test('AC-08, 09, 18: утверждённый JSON, 100/50/0 баллов и сильные стороны', () => {
  assert.equal(validateQuiz(quiz), quiz);
  const correct = Object.fromEntries(quiz.questions.map(q => [q.id, q.correctOptionIds]));
  const full = calculate(quiz, correct);
  assert.equal(full.score, 100);
  assert.ok(full.topics.every(topic => topic.percent === 100));
  assert.deepEqual(recommendations(full.topics, 0), []);
  assert.deepEqual(recommendations(full.topics, 1), []);
  assert.equal(recommendations(full.topics, 2).length, 9);
  const half = calculate(quiz, Object.fromEntries(Object.entries(correct).slice(0, 25)));
  assert.equal(half.score, 50);
  assert.equal(level(half.percent), 1);
  assert.equal(calculate(quiz, {}).score, 0);
});

test('AC-16–17: тематические максимумы, пороги и порядок рекомендаций', () => {
  const single = question('single', 'A', 'AB');
  const topics = [5, 4, 4, 2, 5, 5].map((n, i) => ({ id: String(i), n }));
  const questions = topics.flatMap(topic => Array.from({ length: topic.n }, (_, i) =>
    ({ ...single, topicId: topic.id, id: topic.id + '-' + i })));
  const answers = Object.fromEntries([2, 2, 3, 2, 1, 2].flatMap((n, i) =>
    Array.from({ length: n }, (_, j) => [i + '-' + j, ['A']])));
  const result = calculate({ topics, questions }, answers);
  assert.deepEqual(result.topics.map(t => [t.maximum, t.earned, t.percent, t.category]),
    [[10, 4, 40, 0], [8, 4, 50, 1], [8, 6, 75, 2], [4, 4, 100, 2], [10, 2, 20, 0], [10, 4, 40, 0]]);
  assert.deepEqual(recommendations(result.topics, 0).map(t => t.id), ['4', '0', '5']);
  assert.deepEqual(recommendations(result.topics, 2).map(t => t.id), ['3', '2']);
});

test('AC-20: четыре счётчика, фильтры, глобальные номера и дробная сумма', () => {
  const [first, second] = quiz.questions;
  const [multi, another] = quiz.questions.filter(q => q.type === 'multiple');
  const answers = {
    [first.id]: first.correctOptionIds, [second.id]: ['A'],
    [multi.id]: [multi.correctOptionIds[0]], [another.id]: [another.correctOptionIds[0]]
  };
  const result = calculate(quiz, answers);
  assert.deepEqual(result.counts, { correct: 1, partial: 2, wrong: 1, skipped: 46 });
  assert.ok(Math.abs(result.score - (2 + 4 / 3)) < 1e-12);
  assert.deepEqual(filterRows(result.rows, 'correct').map(row => row.number), [1]);
  assert.equal(filterRows(result.rows, 'errors').length, 49);
  assert.equal(filterRows(result.rows, 'all').length, 50);
});

test('AC-26: валидатор отклоняет повреждения контракта', () => {
  for (const modify of [
    copy => { copy.quizVersion = ''; }, copy => copy.questions.pop(), copy => copy.topics.pop(),
    copy => { copy.questions[1].id = copy.questions[0].id; },
    copy => { copy.questions[0].topicId = 'missing'; },
    copy => { copy.questions[0].lectureNumbers = [21]; },
    copy => { copy.topics[0].lectureNumbers = [0]; },
    copy => { copy.questions[0].options[1].id = copy.questions[0].options[0].id; },
    copy => { copy.questions[0].correctOptionIds = ['missing']; },
    copy => { copy.questions[0].correctOptionIds = ['A', 'A']; },
    copy => { copy.questions[0].explanation = ' '; },
    copy => { [copy.questions[0], copy.questions[15]] = [copy.questions[15], copy.questions[0]]; }
  ]) {
    const copy = structuredClone(quiz);
    modify(copy);
    assert.throws(() => validateQuiz(copy));
  }
});

test('AC-22–24: версия, позиция, повреждения, снимок и дата', () => {
  const active = fresh(quiz);
  active.page = 2;
  active.answers[quiz.questions[0].id] = [...quiz.questions[0].correctOptionIds];
  assert.deepEqual(restore(JSON.stringify(active), quiz), active);
  assert.equal(restore(null, quiz), null);
  const completed = finish(active, quiz);
  active.answers[quiz.questions[0].id].pop();
  completed.result.score = -1;
  const restored = restore(JSON.stringify(completed), quiz);
  assert.equal(restored.result.score, 2);
  assert.equal(restored.completedAt, completed.completedAt);
  assert.throws(() => restore('{', quiz));
  assert.throws(() => restore(JSON.stringify({ ...active, quizVersion: 'other' }), quiz), /несовместима/);
  assert.throws(() => restore(JSON.stringify({ ...active, schemaVersion: 2 }), quiz), /несовместима/);
  assert.throws(() => restore(JSON.stringify({ ...active, page: 5 }), quiz), /повреждена/);
  assert.throws(() => restore(JSON.stringify({ ...active, answers: { bogus: ['A'] } }), quiz), /повреждена/);
});
