import { validateQuiz } from './validation.js';
import { KEY, fresh, restore, finish } from './storage.js';
import { quizPage } from './quiz.js';
import { resultsPage, reviewPage, confetti } from './results.js';
import { button, element, heading } from './ui.js';

const screen = document.querySelector('#screen');
const notice = document.querySelector('#notice');
const dialog = document.querySelector('dialog');
const dialogActions = document.querySelector('#dialog-actions');
const warning = 'Не удалось сохранить данные в браузере. При обновлении страницы прогресс может быть потерян.';
let quiz;
let state;
let stored = null;
let invalid = '';
let unavailable = false;
let conflict = false;
let reviewing = false;
let dialogOpener;
let stopConfetti = () => {};

function showNotice() {
  notice.replaceChildren();
  if (conflict) {
    notice.append(element('div', [
      element('p', 'Попытка изменилась в другой вкладке. Загрузи сохранённое состояние, чтобы продолжить.'),
      button('Загрузить сохранённое состояние', () => loadState(true))
    ], 'alert stack compact'));
  } else if (unavailable) {
    const alert = element('p', warning, 'alert');
    alert.setAttribute('role', 'alert');
    notice.append(alert);
  }
}

function markConflict() {
  if (dialog.open) dialog.close();
  conflict = true;
  screen.inert = true;
  showNotice();
  notice.querySelector('button').focus();
}

function mayChange() {
  if (conflict) return false;
  try {
    if (localStorage.getItem(KEY) !== stored) {
      markConflict();
      return false;
    }
  } catch {
    unavailable = true;
    showNotice();
  }
  return true;
}

function save() {
  try {
    const raw = JSON.stringify(state);
    localStorage.setItem(KEY, raw);
    stored = raw;
    unavailable = false;
  } catch {
    unavailable = true;
  }
  showNotice();
  const hint = document.querySelector('#save-hint');
  if (hint) hint.hidden = unavailable;
}

function loadState(focus = false) {
  let raw;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    unavailable = true;
    showNotice();
    if (!conflict) render(focus);
    return;
  }
  stored = raw;
  state = null;
  invalid = '';
  conflict = false;
  reviewing = false;
  unavailable = false;
  try {
    state = restore(raw, quiz);
  } catch (error) {
    invalid = error instanceof SyntaxError ? 'Сохранённая попытка повреждена.' : error.message;
  }
  render(focus);
}

function confirmAction(title, paragraphs, cancelLabel, confirmLabel, action, opener) {
  document.querySelector('#dialog-title').textContent = title;
  document.querySelector('#dialog-body').replaceChildren(...paragraphs.map(text => element('p', text)));
  const cancel = button(cancelLabel, () => dialog.close());
  dialogActions.replaceChildren(cancel, button(confirmLabel, () => {
    if (!dialog.open) return;
    const trigger = dialogOpener;
    dialogOpener = null;
    dialog.close();
    action();
    if (trigger?.isConnected && !conflict) trigger.focus();
  }, true));
  dialogOpener = opener;
  dialog.showModal();
  cancel.focus();
}

function begin() {
  if (!mayChange()) return;
  state = fresh(quiz);
  save();
  render(true);
}

function removeSaved(next) {
  if (!mayChange()) return;
  if (stored !== null) {
    try {
      localStorage.removeItem(KEY);
      stored = null;
    } catch {
      const alert = element('p', 'Не удалось удалить сохранённую попытку. Попробуй ещё раз.', 'alert');
      alert.setAttribute('role', 'alert');
      showNotice();
      notice.append(alert);
      return;
    }
  }
  invalid = '';
  next();
}

function changeAnswer(id, ids) {
  if (!mayChange()) return false;
  if (ids.length) state.answers = { ...state.answers, [id]: ids };
  else delete state.answers[id];
  save();
  return true;
}

function navigate(delta) {
  if (!mayChange()) return;
  state.page += delta;
  save();
  render(true);
}

function askFinish(event) {
  if (state.status !== 'in_progress' || state.page !== 4 || !mayChange()) return;
  const answered = Object.values(state.answers).filter(ids => ids.length).length;
  const lines = ['Ты ответил на ' + answered + ' из 50 вопросов'];
  if (answered < 50) lines.push('Без ответа: ' + (50 - answered) + '. За эти вопросы будет начислено 0 баллов');
  lines.push('После завершения тестирования изменить ответы будет невозможно');
  confirmAction('Завершить тестирование?', lines, 'Вернуться к тесту', 'Завершить тест', () => {
    if (state.status !== 'in_progress' || !mayChange()) return;
    state = finish(state, quiz);
    save();
    render(true, true);
  }, event.currentTarget);
}

function askRestart(event) {
  confirmAction('Начать тестирование заново?', [
    'Текущие результаты, ответы и персональные рекомендации будут удалены. Восстановить результаты предыдущей попытки будет невозможно'
  ], 'Отмена', 'Начать заново', () => removeSaved(begin), event.currentTarget);
}

function setReview(value) {
  reviewing = value;
  render(true);
}

function completedView(animate) {
  const tabs = [button('Результаты', () => setReview(false)), button('Разбор ответов', () => setReview(true))];
  tabs[Number(reviewing)].setAttribute('aria-current', 'page');
  const nav = element('nav', tabs, 'actions');
  nav.setAttribute('aria-label', 'Итоги тестирования');
  screen.append(nav, reviewing ? reviewPage(state.result, () => setReview(false)) :
    resultsPage(state.result, () => setReview(true), askRestart, animate));
  if (animate) stopConfetti = confetti(state.result.percent);
}

function render(focus = false, animate = false) {
  stopConfetti();
  screen.replaceChildren();
  screen.inert = conflict;
  showNotice();
  if (invalid) {
    screen.append(element('section', [heading('Не удалось восстановить попытку'),
      element('p', invalid), button('Сбросить сохранённую попытку', event => confirmAction(
        'Удалить сохранённую попытку?', ['Ответы и результаты этой попытки будут удалены.'],
        'Отмена', 'Удалить попытку', () => removeSaved(() => { state = null; render(true); }), event.currentTarget
      ), true)], 'card stack'));
  } else if (!state) {
    screen.append(document.querySelector('#welcome').content.cloneNode(true));
    const actions = document.querySelector('#start-actions');
    actions.append(button('Я готов, погнали к тестированию', begin, true),
      element('p', unavailable ? 'Без регистрации.' :
        'Без регистрации. Ответы и результаты сохраняются только в твоём браузере', 'muted small'));
  } else if (state.status === 'in_progress') {
    const hint = element('p', 'Ответы сохраняются автоматически', 'muted small');
    hint.id = 'save-hint';
    hint.hidden = unavailable;
    screen.append(hint, quizPage(quiz, state, changeAnswer, navigate, askFinish));
  } else {
    completedView(animate);
  }
  if (focus) {
    window.scrollTo(0, 0);
    screen.querySelector('h1').focus({ preventScroll: true });
  }
}

async function loadQuiz() {
  const loading = element('p', 'Загружаем вопросы…');
  loading.setAttribute('role', 'status');
  screen.replaceChildren(loading);
  try {
    const response = await fetch('./data/questions.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('Файл с вопросами недоступен.');
    quiz = validateQuiz(await response.json());
  } catch {
    const error = heading('Не удалось загрузить вопросы');
    const message = element('p', 'Файл с вопросами недоступен или содержит ошибку. Попробуй загрузить его снова.');
    message.setAttribute('role', 'alert');
    screen.replaceChildren(element('section', [error, message, button('Повторить загрузку', loadQuiz, true)], 'card stack'));
    error.focus();
    return;
  }
  loadState();
}

dialog.addEventListener('close', () => {
  if (!dialog.open) {
    if (!conflict) dialogOpener?.focus();
    dialogOpener = null;
  }
});

window.addEventListener('storage', event => {
  if (!quiz || conflict || (event.key !== KEY && event.key !== null)) return;
  try {
    // The notification can arrive after a newer value has already been loaded.
    if (localStorage.getItem(KEY) !== stored) markConflict();
  } catch {
    if (event.newValue !== stored) markConflict();
  }
});
loadQuiz();
