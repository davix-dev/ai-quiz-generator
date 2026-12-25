import { QuizQuestion } from '../types';

export interface BankQuestion {
  id: number;
  question: string;
  options: string[];
  correctAnswerIndex: number;
}

export interface StoredBank {
  name: string;
  questions: BankQuestion[];
  savedAt: string;
}

const BANK_STORAGE_KEY = 'ai_quiz_question_bank_v1';

const HEADING_RE = /^\s*(?:#{1,6}\s*)?(?:câu|cau)\s*(\d+)\s*[.:)\-–]\s*(.*)$/i;
const OPTION_RE = /^\s*[-*+]?\s*([A-Za-z])\s*[.)]\s+(.*)$/;
const ANSWER_LINE_RE = /đáp\s*án\s*đúng\s*[:：]\s*([A-Za-z])/i;
const INLINE_ANSWER_RE = /đáp\s*án\s*đúng/i;

interface RawBlock {
  id: number;
  questionLines: string[];
  optionTexts: string[];
  optionLetters: string[];
  explicitLetter?: string;
  inlineLetter?: string;
}

const cleanText = (value: string): string =>
  value
    .replace(/\*\*/g, '')
    .replace(/[`_]/g, '')
    .replace(/←\s*đáp\s*án\s*đúng/gi, '')
    .replace(/\(\s*đáp\s*án\s*đúng\s*\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

const finalizeBlock = (block: RawBlock): BankQuestion | null => {
  const question = cleanText(block.questionLines.join(' '));
  const options = block.optionTexts.map(cleanText);
  if (!question || options.length < 2) return null;

  const explicitIndex = block.explicitLetter
    ? block.optionLetters.indexOf(block.explicitLetter.toUpperCase())
    : -1;
  const inlineIndex = block.inlineLetter
    ? block.optionLetters.indexOf(block.inlineLetter.toUpperCase())
    : -1;

  // Prefer the explicit "Đáp án đúng: X" line, but cross-check with the inline marker.
  let correctAnswerIndex = explicitIndex >= 0 ? explicitIndex : inlineIndex;
  if (correctAnswerIndex < 0 || correctAnswerIndex >= options.length) return null;
  if (explicitIndex >= 0 && inlineIndex >= 0 && explicitIndex !== inlineIndex) {
    console.warn(`Câu ${block.id}: đáp án dòng ("${block.explicitLetter}") và marker ("${block.inlineLetter}") không khớp, dùng dòng đáp án.`);
  }

  return {
    id: block.id,
    question,
    options,
    correctAnswerIndex
  };
};

/**
 * Parse a markdown/plain-text question bank in the format:
 *
 *   ## Câu 16. Nội dung câu hỏi
 *   - A. ...
 *   - B. ...
 *   - C. ...
 *   - D. ... **← ĐÁP ÁN ĐÚNG**
 *   **Đáp án đúng: D**
 */
export const parseQuestionBank = (rawText: string): BankQuestion[] => {
  if (!rawText || !rawText.trim()) return [];

  const text = rawText.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  const blocks: RawBlock[] = [];
  let current: RawBlock | null = null;

  const flush = () => {
    if (current) blocks.push(current);
    current = null;
  };

  for (const line of lines) {
    const heading = line.match(HEADING_RE);
    if (heading) {
      flush();
      current = {
        id: Number(heading[1]),
        questionLines: [heading[2] || ''],
        optionTexts: [],
        optionLetters: []
      };
      continue;
    }

    if (!current) continue;

    const answerLine = line.match(ANSWER_LINE_RE);
    if (answerLine && !OPTION_RE.test(line)) {
      current.explicitLetter = answerLine[1].toUpperCase();
      continue;
    }

    const option = line.match(OPTION_RE);
    if (option) {
      const letter = option[1].toUpperCase();
      const hasInlineMarker = INLINE_ANSWER_RE.test(option[2]);
      current.optionLetters.push(letter);
      current.optionTexts.push(option[2]);
      if (hasInlineMarker) current.inlineLetter = letter;
      continue;
    }

    if (!line.trim()) continue;

    // Multi-line question stem or option continuation.
    if (current.optionLetters.length === 0) {
      current.questionLines.push(line);
    } else {
      current.optionTexts[current.optionTexts.length - 1] += ` ${line}`;
    }
  }
  flush();

  const byId = new Map<number, BankQuestion>();
  for (const block of blocks) {
    const parsed = finalizeBlock(block);
    if (parsed) byId.set(parsed.id, parsed);
  }

  return Array.from(byId.values()).sort((a, b) => a.id - b.id);
};

/**
 * Parse ranges like "1-100, 201-262", "1-110 và 201-262" or "5; 8; 12" against
 * the ids that actually exist in the bank. An empty spec means "all".
 */
export const parseQuestionRanges = (spec: string, availableIds: number[]): number[] => {
  const available = new Set(availableIds);
  const normalized = (spec || '')
    .toLowerCase()
    .replace(/\s*(?:và|đến|to)\s*/gi, ',')
    .replace(/[;\n]/g, ',');

  if (!normalized.trim()) {
    return Array.from(available).sort((a, b) => a - b);
  }

  const result = new Set<number>();
  for (const part of normalized.split(',').map(p => p.trim()).filter(Boolean)) {
    const range = part.match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      const [lo, hi] = start <= end ? [start, end] : [end, start];
      for (let id = lo; id <= hi; id++) {
        if (available.has(id)) result.add(id);
      }
    } else if (/^\d+$/.test(part)) {
      const id = Number(part);
      if (available.has(id)) result.add(id);
    }
  }

  return Array.from(result).sort((a, b) => a - b);
};

export const shuffleArray = <T,>(input: T[]): T[] => {
  const result = [...input];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

export const pickRandomQuestions = (questions: BankQuestion[], count: number): BankQuestion[] => {
  if (count >= questions.length) return shuffleArray(questions);
  return shuffleArray(questions).slice(0, Math.max(1, count));
};

export interface ShuffledOptions {
  options: string[];
  correctAnswerIndex: number;
}

export const shuffleQuestionOptions = (question: BankQuestion): ShuffledOptions => {
  const items = question.options.map((text, index) => ({
    text,
    isCorrect: index === question.correctAnswerIndex
  }));
  const shuffled = shuffleArray(items);
  return {
    options: shuffled.map(item => item.text),
    correctAnswerIndex: shuffled.findIndex(item => item.isCorrect)
  };
};

export const bankQuestionToQuiz = (
  question: BankQuestion,
  overrides?: { question?: string; explanation?: string },
  sourceFile?: string
): QuizQuestion => {
  const shuffled = shuffleQuestionOptions(question);
  const correctText = question.options[question.correctAnswerIndex].replace(/[.\s]+$/, '');
  return {
    type: 'multiple_choice',
    question: overrides?.question || question.question,
    options: shuffled.options,
    correctAnswerIndex: shuffled.correctAnswerIndex,
    explanation: overrides?.explanation || `Đáp án đúng theo tài liệu: ${correctText}.`,
    sourceNumber: question.id,
    sourceFile
  };
};

export const getDefaultRangeSpec = (questions: BankQuestion[]): string => {
  if (questions.length === 0) return '';
  const ids = questions.map(q => q.id);
  const min = Math.min(...ids);
  const max = Math.max(...ids);
  const isExamScope = min <= 100 && max >= 262;
  return isExamScope ? '1-100, 201-262' : `${min}-${max}`;
};

export const saveQuestionBank = (name: string, questions: BankQuestion[]): void => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const payload: StoredBank = {
      name,
      questions,
      savedAt: new Date().toISOString()
    };
    window.localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(payload));
  } catch (error) {
    console.warn('Không lưu được ngân hàng câu hỏi:', error);
  }
};

export const loadQuestionBank = (): StoredBank | null => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(BANK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.questions)) return null;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : 'Ngân hàng câu hỏi',
      questions: parsed.questions as BankQuestion[],
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : ''
    };
  } catch (error) {
    console.warn('Không đọc được ngân hàng câu hỏi:', error);
    return null;
  }
};

export const clearQuestionBank = (): void => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(BANK_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
};
