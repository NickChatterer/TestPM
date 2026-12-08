const filled = value => typeof value === 'string' && value.trim().length > 0;
const unique = values => new Set(values).size === values.length;
const lectures = values => Array.isArray(values) && values.length > 0 &&
  unique(values) && values.every(n => Number.isInteger(n) && n >= 1 && n <= 21);
const entries = values => Array.isArray(values) &&
  values.every(value => value && filled(value.id)) && unique(values.map(value => value.id));

export function validateQuiz(data) {
  if (!data || !filled(data.quizVersion) || !entries(data.topics) || data.topics.length !== 9 ||
      !entries(data.questions) || data.questions.length !== 50) {
    throw new Error('Проверь версию и списки тем и вопросов.');
  }
  const topics = new Map(data.topics.map(topic => [topic.id, topic]));
  for (const topic of data.topics) {
    if (!filled(topic.title) || !filled(topic.recommendation) || !lectures(topic.lectureNumbers) ||
        !data.questions.some(question => question.topicId === topic.id)) {
      throw new Error('Проверь описание, лекции и вопросы каждой темы.');
    }
  }
  for (const question of data.questions) {
    const topic = topics.get(question.topicId);
    if (!topic || !filled(question.text) || !filled(question.explanation) ||
        !lectures(question.lectureNumbers) || !question.lectureNumbers.every(n => topic.lectureNumbers.includes(n)) ||
        !entries(question.options) || question.options.length < 2 || !question.options.every(o => filled(o.text))) {
      throw new Error('Проверь содержание вопросов, варианты и ссылки на темы.');
    }
    const keys = question.correctOptionIds;
    if (!Array.isArray(keys) || !unique(keys) || !keys.every(key => question.options.some(o => o.id === key)) ||
        (question.type === 'single' ? keys.length !== 1 :
          question.type !== 'multiple' || keys.length < 2 || keys.length >= question.options.length)) {
      throw new Error('Проверь типы вопросов и ключи ответов.');
    }
  }
  for (let offset = 0; offset < 50; offset += 10) {
    if (data.questions.slice(offset, offset + 10).filter(q => q.type === 'multiple').length !== 1) {
      throw new Error('На каждой странице должен быть один вопрос с несколькими ответами.');
    }
  }
  return data;
}
