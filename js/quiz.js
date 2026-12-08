import { element, button, heading, progress } from './ui.js';

export function quizPage(quiz, state, change, navigate, complete) {
  const offset = state.page * 10;
  const count = element('p', '', 'muted');
  count.setAttribute('role', 'status');
  const bar = progress('Отвеченные вопросы', 0, 50);
  function updateProgress() {
    const answered = Object.values(state.answers).filter(ids => ids.length > 0).length;
    count.textContent = 'Отвечено ' + answered + ' из 50';
    bar.value = answered;
  }
  updateProgress();
  const cards = quiz.questions.slice(offset, offset + 10).map((question, index) => {
    const multi = question.type === 'multiple';
    const instruction = element('p', multi ? 'Выбери все подходящие варианты' : 'Выбери один вариант ответа', 'muted');
    instruction.id = 'instruction-' + (offset + index);
    const group = element('fieldset');
    group.setAttribute('aria-describedby', instruction.id);
    group.append(element('legend', question.text), instruction);
    const inputs = question.options.map(option => {
      const input = element('input');
      input.type = multi ? 'checkbox' : 'radio';
      input.name = 'question-' + (offset + index);
      input.value = option.id;
      input.checked = Object.hasOwn(state.answers, question.id) && state.answers[question.id].includes(option.id);
      input.addEventListener('change', () => update(inputs.filter(i => i.checked).map(i => i.value)));
      group.append(element('label', [input, element('span', option.text)], 'option'));
      return input;
    });
    const reset = button('Сбросить ответ', () => {
      if (!update([])) return;
      inputs.forEach(input => { input.checked = false; });
      inputs[0].focus();
    });
    reset.disabled = !inputs.some(input => input.checked);
    function update(ids) {
      if (!change(question.id, ids)) {
        const previous = Object.hasOwn(state.answers, question.id) ? state.answers[question.id] : [];
        inputs.forEach(input => { input.checked = previous.includes(input.value); });
        return false;
      }
      reset.disabled = ids.length === 0;
      updateProgress();
      return true;
    }
    return element('article', [
      element('div', [element('span', 'Вопрос ' + (offset + index + 1)), element('span', 'До 2 баллов')], 'meta'),
      group, reset
    ], 'card stack');
  });
  const back = button('Назад', () => navigate(-1));
  back.disabled = state.page === 0;
  const next = state.page === 4 ? button('Завершить тест', complete, true) :
    button('Далее', () => navigate(1), true);
  return element('div', [
    element('section', [heading('Страница ' + (state.page + 1) + ' из 5'), count, bar], 'card stack'),
    ...cards, element('nav', [back, next], 'actions split')
  ], 'stack');
}
