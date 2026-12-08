import { CATEGORIES, LABELS, STATUS, filterRows, format, level, percentage, recommendations } from './scoring.js';
import { button, element, heading, lectureLabel, progress } from './ui.js';

const feedback = [
  'Используй разбор ответов и рекомендации, чтобы понять, с чего начать повторение.',
  'Ты освоил значительную часть материала. Обрати внимание на темы, которые требуют закрепления.',
  'Поздравляем с высоким результатом. Разбор поможет закрепить оставшиеся темы.',
  'Поздравляем с отличным результатом итогового тестирования.'
];
const tones = ['low', 'middle', 'high'];
const topicPercent = topic => percentage(topic.percent, [50, 75]);

function topicRecommendations(topics, category) {
  const matches = recommendations(topics, category);
  if (!matches.length) return null;
  const items = matches.map(topic => {
    const item = element('li', [element('strong', topic.title + ' · ' + topicPercent(topic))], 'stack compact');
    if (category < 2) item.append(element('p', lectureLabel(topic.lectureNumbers), 'muted'), element('p', topic.recommendation));
    return item;
  });
  const list = element('ul', items, 'plain stack');
  return category === 2 ? list : element('div', [element('h3', CATEGORIES[category]), list], 'stack compact');
}

export function resultsPage(result, review, restart, animate) {
  const band = level(result.percent);
  const ring = element('div', [element('strong', percentage(result.percent)),
    element('span', format(result.score) + ' из 100 баллов', 'muted')], 'ring' + (animate ? ' animate' : ''));
  ring.style.setProperty('--target', result.percent + '%');
  const overview = element('section', [ring, heading(STATUS[band]), element('p', feedback[band], 'muted')], 'card stack overview');
  const counters = element('dl', Object.entries({
    correct: 'Полностью верно', partial: 'Частично верно', wrong: 'Неверно', skipped: 'Пропущено'
  }).map(([status, label]) => element('div', [element('dt', label), element('dd', String(result.counts[status]))], 'surface')), 'counters');
  const stats = result.topics.map(topic => element('li', [
    element('strong', topic.title),
    element('p', format(topic.earned) + ' из ' + topic.maximum + ' баллов · ' + topicPercent(topic), 'muted'),
    progress(topic.title, topic.earned, topic.maximum, tones[topic.category]),
    element('p', CATEGORIES[topic.category], tones[topic.category])
  ], 'surface stack compact'));
  const weak = [topicRecommendations(result.topics, 0), topicRecommendations(result.topics, 1)].filter(Boolean);
  return element('div', [
    overview, counters,
    element('section', [element('h2', 'Твои знания по направлениям'), element('ul', stats, 'plain stack')], 'card stack'),
    element('section', [element('h2', 'Рекомендации для развития'),
      ...(weak.length ? weak : [element('p', 'По результатам теста нет тем, требующих дополнительного закрепления')])], 'card stack'),
    element('section', [element('h2', 'Сильные стороны'),
      topicRecommendations(result.topics, 2) ?? element('p', 'Пока ни одна тема не достигла порога сильной стороны')], 'card stack'),
    element('div', [button('Пройти заново', restart), button('Посмотреть ответы', review, true)], 'actions split')
  ], 'stack');
}

function reviewCard(row) {
  const { question, selected, status, score, number } = row;
  const tone = { correct: 'high', partial: 'middle', wrong: 'low', skipped: 'muted' }[status];
  const options = question.options.map(option => {
    const chosen = selected.includes(option.id);
    const correct = question.correctOptionIds.includes(option.id);
    const label = correct ? (chosen ? 'Выбран верно' : 'Правильный ответ не выбран') :
      (chosen ? 'Выбран ошибочно' : 'Не выбран');
    const style = correct ? (chosen ? 'hit' : 'missed') : (chosen ? 'mistake' : '');
    return element('li', [element('span', option.text), element('small', label)], 'review-option ' + style);
  });
  return element('article', [
    element('div', [element('span', 'Вопрос ' + number), element('span', format(score) + ' из 2 баллов')], 'meta'),
    element('h2', question.text), element('strong', LABELS[status], tone),
    element('ul', options, 'plain stack compact'), element('p', question.explanation),
    element('p', 'Материал для повторения: ' + lectureLabel(question.lectureNumbers), 'muted')
  ], 'card stack');
}

export function reviewPage(result, back) {
  const list = element('div', null, 'stack');
  const summary = element('p', '', 'muted');
  summary.setAttribute('role', 'status');
  const controls = Object.entries({ all: 'Все вопросы', correct: 'Правильные', errors: 'Ошибки' })
    .map(([key, label]) => [key, button(label, () => select(key))]);
  function select(filter) {
    controls.forEach(([key, control]) => control.setAttribute('aria-pressed', String(key === filter)));
    const rows = filterRows(result.rows, filter);
    summary.textContent = rows.length ? 'Показано вопросов: ' + rows.length :
      (filter === 'correct' ? 'Нет полностью правильных ответов.' : 'Нет ошибок и пропусков.');
    list.replaceChildren(...rows.map(reviewCard));
  }
  const filters = element('div', controls.map(([, control]) => control), 'actions');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Фильтр вопросов');
  select('all');
  return element('div', [
    heading('Разбор ответов'), element('div', [button('Вернуться к результатам', back)], 'actions'),
    filters, summary, list, element('div', [button('Вернуться к результатам', back)], 'actions')
  ], 'stack');
}

export function confetti(percent) {
  if (level(percent) < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const canvas = element('canvas', null, 'confetti');
  let context;
  try {
    context = canvas.getContext('2d');
  } catch {
    return () => {};
  }
  if (!context) return () => {};
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const strong = level(percent) === 3;
  const duration = strong ? 3000 : 2000;
  const colors = ['#528bff', '#38bdf8', '#a78bfa', '#34d399'];
  const pieces = Array.from({ length: strong ? 100 : 45 }, (_, i) => ({
    x: Math.random(), y: Math.random(), drift: Math.random() - 0.5, angle: Math.random() * Math.PI,
    color: colors[i % colors.length]
  }));
  const start = performance.now();
  let frame;
  function stop() {
    cancelAnimationFrame(frame);
    canvas.remove();
  }
  function draw(now) {
    const time = Math.min(1, (now - start) / duration);
    if (time >= 1) { stop(); return; }
    if (canvas.width !== innerWidth) canvas.width = innerWidth;
    if (canvas.height !== innerHeight) canvas.height = innerHeight;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.globalAlpha = Math.min(1, (1 - time) * 3);
    for (const piece of pieces) {
      context.save();
      context.translate((piece.x + piece.drift * time * 0.22) * canvas.width,
        (time * 1.7 - piece.y * 0.7) * canvas.height);
      context.rotate(piece.angle + time * 8);
      context.fillStyle = piece.color;
      context.fillRect(-3, -2, 7, 4);
      context.restore();
    }
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return stop;
}
