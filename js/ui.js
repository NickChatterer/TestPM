export function element(tag, content, className) {
  const node = document.createElement(tag);
  if (typeof content === 'string') node.textContent = content;
  else if (content) node.append(...content);
  if (className) node.className = className;
  return node;
}

export function button(label, action, primary = false) {
  const node = element('button', label, primary ? 'primary' : '');
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

export function heading(label) {
  const node = element('h1', label);
  node.tabIndex = -1;
  return node;
}

export function progress(label, value, max, tone = '') {
  const bar = element('progress', null, tone);
  bar.max = max;
  bar.value = value;
  bar.setAttribute('aria-label', label);
  return bar;
}

export function lectureLabel(numbers) {
  return (numbers.length === 1 ? 'лекция №' : 'лекции №') + numbers.join(', №');
}
