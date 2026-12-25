import { TopicProgress, IncorrectQuestion, QuizQuestion } from '../types';

const PROGRESS_KEY = 'ai_quiz_topic_progress_v1';
const INCORRECT_KEY = 'ai_quiz_incorrect_questions_v1';
const LOCAL_USER_ID = 'local-user';

// Topic names are used as stable keys; normalize the same way as before.
const topicId = (topic: string): string => {
  const normalized = topic.trim().toLowerCase().replace(/\//g, '-');
  return normalized || 'unknown-topic';
};

const hasStorage = (): boolean => {
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
};

const readJson = <T,>(key: string, fallback: T): T => {
  if (!hasStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T) : fallback;
  } catch (error) {
    console.warn(`Không đọc được dữ liệu local (${key}):`, error);
    return fallback;
  }
};

const writeJson = (key: string, value: unknown): void => {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`Không ghi được dữ liệu local (${key}):`, error);
  }
};

const readProgress = (): TopicProgress[] => readJson<TopicProgress[]>(PROGRESS_KEY, []);
const writeProgress = (items: TopicProgress[]): void => writeJson(PROGRESS_KEY, items);
const readIncorrect = (): IncorrectQuestion[] => readJson<IncorrectQuestion[]>(INCORRECT_KEY, []);
const writeIncorrect = (items: IncorrectQuestion[]): void => writeJson(INCORRECT_KEY, items);

const createId = (): string => {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fall through to the timestamp-based id.
  }
  return `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
};

const normalizeQuestionText = (value: string): string =>
  (value || '').toLowerCase().replace(/\s+/g, ' ').trim();

const findIncorrectIndex = (
  items: IncorrectQuestion[],
  question: QuizQuestion,
  normalizedTopic: string
): number => {
  return items.findIndex(item => {
    // 1) Exact stored id (review / improvement mode)
    if (question.id && item.id === question.id) return true;

    // 2) Same bank question (source number), even if the wording was paraphrased
    if (
      typeof question.sourceNumber === 'number' &&
      typeof item.sourceNumber === 'number' &&
      item.sourceNumber === question.sourceNumber &&
      (!question.sourceFile || !item.sourceFile || question.sourceFile === item.sourceFile)
    ) {
      return true;
    }

    // 3) Same wording in the same topic (AI-generated questions)
    return (item.normalizedTopic || topicId(item.topic)) === normalizedTopic &&
      normalizeQuestionText(item.question) === normalizeQuestionText(question.question ?? '');
  });
};

export const saveQuestionResult = async (
  topic: string,
  question: QuizQuestion,
  userAnswer: any,
  isCorrect: boolean
): Promise<void> => {
  const now = new Date().toISOString();
  const normalizedTopic = topicId(topic);
  const progress = readProgress();
  const index = progress.findIndex(p => (p.normalizedTopic || topicId(p.topic)) === normalizedTopic);

  if (index >= 0) {
    const existing = progress[index];
    progress[index] = {
      ...existing,
      correctCount: (existing.correctCount || 0) + (isCorrect ? 1 : 0),
      incorrectCount: (existing.incorrectCount || 0) + (isCorrect ? 0 : 1),
      masteryScore: Math.max(0, Math.min(100, (existing.masteryScore || 0) + (isCorrect ? 10 : -5))),
      lastUpdated: now,
      normalizedTopic,
      // Keep the "prettier" (longer) display name when a topic is re-used.
      topic: topic.length > (existing.topic || '').length ? topic.trim() : existing.topic
    };
  } else {
    progress.push({
      userId: LOCAL_USER_ID,
      topic: topic.trim(),
      normalizedTopic,
      correctCount: isCorrect ? 1 : 0,
      incorrectCount: isCorrect ? 0 : 1,
      masteryScore: isCorrect ? 10 : 0,
      lastUpdated: now
    });
  }

  writeProgress(progress);

  const incorrect = readIncorrect();
  const matchIndex = findIncorrectIndex(incorrect, question, normalizedTopic);

  // Answered correctly: remove the question from the wrong-answer bank.
  if (isCorrect) {
    if (matchIndex >= 0) {
      incorrect.splice(matchIndex, 1);
      writeIncorrect(incorrect);
    }
    return;
  }

  const questionType = question.type || 'multiple_choice';

  // Store what the user actually picked, so the review screen can show it.
  const answerPatch: Partial<IncorrectQuestion> = {};
  if (questionType === 'true_false') {
    if (userAnswer && typeof userAnswer === 'object') {
      answerPatch.userTrueFalseAnswers = userAnswer;
    } else if (typeof userAnswer === 'string') {
      try {
        answerPatch.userTrueFalseAnswers = JSON.parse(userAnswer);
      } catch {
        // Optional metadata only.
      }
    }
  } else if (typeof userAnswer === 'number') {
    answerPatch.userAnswerIndex = userAnswer;
  } else if (typeof userAnswer === 'string') {
    answerPatch.userTextAnswer = userAnswer;
  }

  // Answered wrong again: update the existing entry instead of duplicating it.
  if (matchIndex >= 0) {
    const existing = incorrect[matchIndex];
    const updated: IncorrectQuestion = {
      ...existing,
      topic: topic.trim(),
      normalizedTopic,
      question: question.question || existing.question,
      explanation: question.explanation ?? existing.explanation ?? '',
      timestamp: now,
      ...answerPatch
    };

    if (answerPatch.userTrueFalseAnswers === undefined) delete updated.userTrueFalseAnswers;
    if (answerPatch.userAnswerIndex === undefined) delete updated.userAnswerIndex;
    if (answerPatch.userTextAnswer === undefined) delete updated.userTextAnswer;

    if (question.sourceNumber != null) updated.sourceNumber = question.sourceNumber;
    if (question.sourceFile) updated.sourceFile = question.sourceFile;

    incorrect[matchIndex] = updated;
    writeIncorrect(incorrect);
    return;
  }

  const incorrectData: IncorrectQuestion = {
    id: createId(),
    userId: LOCAL_USER_ID,
    topic: topic.trim(),
    normalizedTopic,
    question: question.question ?? '',
    type: questionType,
    explanation: question.explanation ?? '',
    timestamp: now,
    ...answerPatch
  };

  if (question.sourceNumber != null) incorrectData.sourceNumber = question.sourceNumber;
  if (question.sourceFile) incorrectData.sourceFile = question.sourceFile;

  if (questionType === 'multiple_choice') {
    const options = Array.isArray(question.options) && question.options.length > 0
      ? question.options.map(o => (typeof o === 'string' ? o : o == null ? '' : String(o)))
      : ['', ''];
    incorrectData.options = options;
    incorrectData.correctAnswerIndex = typeof question.correctAnswerIndex === 'number' ? question.correctAnswerIndex : 0;
  } else if (questionType === 'short_answer') {
    incorrectData.correctTextAnswer = typeof question.correctTextAnswer === 'string' ? question.correctTextAnswer : '';
  } else if (questionType === 'true_false') {
    incorrectData.trueFalseQueries = Array.isArray(question.trueFalseQueries) && question.trueFalseQueries.length > 0
      ? question.trueFalseQueries
      : [{ content: '', isTrue: false, explanation: '' }];
  }

  if (question.hasMathGraph) {
    incorrectData.hasMathGraph = question.hasMathGraph;
    if (question.mathGraphConfig !== undefined) incorrectData.mathGraphConfig = question.mathGraphConfig;
  }

  incorrect.push(incorrectData);
  writeIncorrect(incorrect);
};

export const getTopicProgress = async (): Promise<TopicProgress[]> => {
  return readProgress();
};

export const getIncorrectQuestions = async (topic?: string): Promise<IncorrectQuestion[]> => {
  const all = readIncorrect();
  if (!topic) return all;
  const normalized = topicId(topic);
  return all.filter(q => (q.normalizedTopic || topicId(q.topic)) === normalized);
};

export const clearKnowledgeMapData = async (topic?: string): Promise<void> => {
  if (!topic) {
    writeProgress([]);
    writeIncorrect([]);
    return;
  }

  const normalized = topicId(topic);
  writeProgress(readProgress().filter(p => (p.normalizedTopic || topicId(p.topic)) !== normalized));
  writeIncorrect(readIncorrect().filter(q => (q.normalizedTopic || topicId(q.topic)) !== normalized));
};

export const mergeTopics = async (mapping: Record<string, string>): Promise<void> => {
  const now = new Date().toISOString();

  // 1. Update incorrect questions
  const incorrect = readIncorrect().map(q => {
    const canonical = mapping[q.topic];
    if (!canonical || canonical === q.topic) return q;
    return { ...q, topic: canonical, normalizedTopic: topicId(canonical) };
  });
  writeIncorrect(incorrect);

  // 2. Group progress by canonical topic and merge duplicates
  const groups = new Map<string, TopicProgress[]>();
  readProgress().forEach(p => {
    const canonical = mapping[p.topic] || p.topic;
    const list = groups.get(canonical) || [];
    list.push(p);
    groups.set(canonical, list);
  });

  const merged: TopicProgress[] = [];
  for (const [canonical, sources] of groups.entries()) {
    if (sources.length > 1) {
      merged.push({
        userId: LOCAL_USER_ID,
        topic: canonical,
        normalizedTopic: topicId(canonical),
        correctCount: sources.reduce((sum, s) => sum + (s.correctCount || 0), 0),
        incorrectCount: sources.reduce((sum, s) => sum + (s.incorrectCount || 0), 0),
        masteryScore: Math.min(100, sources.reduce((sum, s) => sum + (s.masteryScore || 0), 0)),
        lastUpdated: now
      });
    } else {
      const source = sources[0];
      merged.push({
        ...source,
        topic: canonical,
        normalizedTopic: topicId(canonical),
        lastUpdated: now
      });
    }
  }

  writeProgress(merged);
};

export const removeIncorrectQuestion = async (questionId: string): Promise<void> => {
  writeIncorrect(readIncorrect().filter(q => q.id !== questionId));
};

export const getTopicContext = async (topic: string) => {
  const normalized = topicId(topic);
  const progress = readProgress().find(p => (p.normalizedTopic || topicId(p.topic)) === normalized) || null;
  const incorrectQs = await getIncorrectQuestions(topic);

  return {
    progress,
    recentErrors: incorrectQs.slice(0, 5).map(q => ({
      question: q.question,
      explanation: q.explanation
    }))
  };
};

// ---- Backup / restore helpers (local-only data) ----

export const exportKnowledgeData = (): string => {
  return JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    topicProgress: readProgress(),
    incorrectQuestions: readIncorrect()
  }, null, 2);
};

export const importKnowledgeData = (json: string): { progress: number; questions: number } => {
  const data = JSON.parse(json);
  const progress = Array.isArray(data?.topicProgress) ? data.topicProgress : null;
  const questions = Array.isArray(data?.incorrectQuestions) ? data.incorrectQuestions : null;

  if (!progress || !questions) {
    throw new Error('File JSON không đúng định dạng dữ liệu Bản đồ tri thức.');
  }

  writeProgress(progress);
  writeIncorrect(questions);
  return { progress: progress.length, questions: questions.length };
};

export const clearAllKnowledgeData = (): void => {
  writeProgress([]);
  writeIncorrect([]);
};
