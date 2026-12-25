import React, { useState, useRef, useEffect } from 'react';
import { 
  generateQuizQuestions, 
  evaluateQuizPerformance, 
  generateMoreQuestions, 
  generateStudyMaterial, 
  generateAlgorithmQuiz, 
  chatWithAI, 
  getActiveModel,
  getActiveProvider,
  getDeepSeekApiKey,
  getOpenCodeApiKey,
  getGroqApiKey,
  getOpenRouterApiKey,
  paraphraseBankQuestions,
  generateVerifiedVariants,
  VerifiedVariant
} from './services/geminiService';
import { QuizQuestion, IncorrectQuestion, GenerationState, QuizEvaluation, ExtensionConfig, AppMode, StudyMaterial, AlgorithmQuiz, FeynmanState, ChatMessage, AIProvider } from './types';
import QuizCard from './components/QuizCard';
import ErrorBoundary from './components/ErrorBoundary';
import StudyView from './components/StudyView';
import AlgorithmCard from './components/AlgorithmCard';
import { FeynmanChat } from './components/FeynmanChat';
import KnowledgeMap from './components/KnowledgeMap';
import ModelSettingsModal from './components/ModelSettingsModal';
import { Cpu, Settings, Sparkles, FileText, CheckCircle2, Loader2, Trash2, Brain, Rocket, Globe } from 'lucide-react';
import { extractTextFromPdf } from './services/pdfService';
import {
  BankQuestion,
  parseQuestionBank,
  parseQuestionRanges,
  pickRandomQuestions,
  bankQuestionToQuiz,
  getDefaultRangeSpec,
  saveQuestionBank,
  loadQuestionBank,
  clearQuestionBank,
  shuffleArray
} from './services/questionBank';
import { saveQuestionResult, removeIncorrectQuestion, getTopicContext, getTopicProgress, getIncorrectQuestions } from './services/localStoreService';
import mammoth from 'mammoth';

type ExtendedAppMode = AppMode | 'knowledge_map';

const App: React.FC = () => {
  const [mode, setMode] = useState<ExtendedAppMode>('quiz');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [currentProvider, setCurrentProvider] = useState<AIProvider>(getActiveProvider());
  const [currentModel, setCurrentModel] = useState<string>(getActiveModel());
  const [topic, setTopic] = useState('');
  const [standardizedTopic, setStandardizedTopic] = useState('');
  const [useSearch, setUseSearch] = useState(false);
  const [quizFormat, setQuizFormat] = useState<'multiple_choice' | 'short_answer' | 'mixed' | 'true_false'>('multiple_choice');
  const [isReviewMode, setIsReviewMode] = useState(false);
  const [correctedQuestionKeys, setCorrectedQuestionKeys] = useState<Set<string>>(new Set());
  
  // Document Context State
  const [referenceDocument, setReferenceDocument] = useState<File | null>(null);
  const [documentParsedText, setDocumentParsedText] = useState('');
  const [isParsingDoc, setIsParsingDoc] = useState(false);

  // Question bank state (parsed from a markdown/CSV/JSON file, answers come from the source)
  const [questionBank, setQuestionBank] = useState<BankQuestion[]>([]);
  const [bankSourceName, setBankSourceName] = useState('');
  const [bankRangeSpec, setBankRangeSpec] = useState('');
  const [bankCount, setBankCount] = useState(10);
  const [bankMode, setBankMode] = useState<'exact' | 'paraphrase'>('exact');
  
  // Quiz State
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [userAnswers, setUserAnswers] = useState<Record<number, number | string>>({});
  const [batchStartIndex, setBatchStartIndex] = useState(0);

  const [evaluation, setEvaluation] = useState<QuizEvaluation | null>(null);
  const [evalLoading, setEvalLoading] = useState(false);
  const [extConfig, setExtConfig] = useState<ExtensionConfig>({ count: 5, difficulty: 'medium', type: 'similar' });
  const [extLoading, setExtLoading] = useState(false);

  // Study State
  const [studyMaterial, setStudyMaterial] = useState<StudyMaterial | null>(null);

  // Algorithm State
  const [algoData, setAlgoData] = useState<AlgorithmQuiz | null>(null);

  // Feynman State
  const [feynman, setFeynman] = useState<FeynmanState>({
    isActive: false,
    concept: '',
    messages: [],
    isLoading: false
  });

  const [status, setStatus] = useState<GenerationState>({
    isLoading: false,
    error: null,
    isComplete: false,
  });

  const bottomRef = useRef<HTMLDivElement>(null);
  const quizTopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (batchStartIndex > 0 && quizTopRef.current) {
      setTimeout(() => {
        quizTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [batchStartIndex]);

  useEffect(() => {
    const saved = loadQuestionBank();
    if (saved && saved.questions.length > 0) {
      setQuestionBank(saved.questions);
      setBankSourceName(saved.name);
      setBankRangeSpec(getDefaultRangeSpec(saved.questions));
      setBankCount(Math.min(10, saved.questions.length));
    }
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReferenceDocument(file);
    setIsParsingDoc(true);
    try {
      const lowerName = file.name.toLowerCase();
      let text = '';

      if (lowerName.endsWith('.txt') || lowerName.endsWith('.csv') || lowerName.endsWith('.md')) {
        text = await file.text();
      } else if (lowerName.endsWith('.docx')) {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        text = result.value;
      } else if (lowerName.endsWith('.pdf')) {
        text = await extractTextFromPdf(file);
      } else {
        alert("Định dạng file chưa được hỗ trợ. Vui lòng tải lên file .pdf, .docx, .txt, .md hoặc .csv");
        setReferenceDocument(null);
        setDocumentParsedText('');
        return;
      }

      setDocumentParsedText(text);

      // If the document is a question bank (question + options + answer key),
      // parse it so answers never have to be decided by an LLM.
      const parsedBank = parseQuestionBank(text);
      if (parsedBank.length >= 5) {
        setQuestionBank(parsedBank);
        setBankSourceName(file.name);
        setBankRangeSpec(getDefaultRangeSpec(parsedBank));
        setBankCount(Math.min(10, parsedBank.length));
        saveQuestionBank(file.name, parsedBank);
      } else {
        setQuestionBank([]);
        setBankSourceName('');
        setBankRangeSpec('');
        clearQuestionBank();
      }
    } catch (err: any) {
      console.error("Lỗi khi đọc file:", err);
      alert(`Đã xảy ra lỗi khi đọc nội dung file: ${err?.message || ''}`);
      setReferenceDocument(null);
      setDocumentParsedText('');
    } finally {
      setIsParsingDoc(false);
    }
  };

  const handleRemoveDocument = () => {
    setReferenceDocument(null);
    setDocumentParsedText('');
    setQuestionBank([]);
    setBankSourceName('');
    setBankRangeSpec('');
    clearQuestionBank();
  };

  const handleModeChange = (newMode: ExtendedAppMode) => {
    setMode(newMode);
    setStatus({ isLoading: false, error: null, isComplete: false });
    // Reset specific states
    if (newMode === 'algorithm') setAlgoData(null);
    if (newMode === 'study') setStudyMaterial(null);
    if (newMode === 'quiz') {
        setQuestions([]); 
        setEvaluation(null);
        setCorrectedQuestionKeys(new Set());
    }
  };

  const generateQuizFromBank = async () => {
    const availableIds = questionBank.map(q => q.id);
    const ids = parseQuestionRanges(bankRangeSpec, availableIds);
    if (ids.length === 0) {
      throw new Error('Không có câu nào trong phạm vi đã chọn. Ví dụ hợp lệ: "1-100, 201-262".');
    }

    const idSet = new Set(ids);
    const pool = questionBank.filter(q => idSet.has(q.id));
    const count = Math.min(Math.max(1, bankCount || 1), pool.length);
    const selected = pickRandomQuestions(pool, count);

    let overrides: Record<number, { question: string; explanation: string }> = {};
    if (bankMode === 'paraphrase') {
      overrides = await paraphraseBankQuestions(selected.map(q => ({
        id: q.id,
        question: q.question,
        options: q.options,
        correctAnswerIndex: q.correctAnswerIndex
      })));
    }

    const quizQuestions = selected.map(q => bankQuestionToQuiz(q, overrides[q.id], bankSourceName));
    const label = topic.trim() || (bankSourceName ? `Ngân hàng: ${bankSourceName}` : 'Ngân hàng câu hỏi');

    setStandardizedTopic(label);
    setQuestions(quizQuestions);
    setUserAnswers({});
    setBatchStartIndex(0);
    setEvaluation(null);
    setIsReviewMode(false);
    setCorrectedQuestionKeys(new Set());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasBank = mode === 'quiz' && questionBank.length > 0;
    // Allow empty topic for Algorithm mode (random topic) and for question-bank quizzes.
    if (mode !== 'algorithm' && !topic.trim() && !documentParsedText && !hasBank) return;

    const requiresAI = !hasBank || bankMode === 'paraphrase';

    if (requiresAI && currentProvider === 'opencode' && !getOpenCodeApiKey().trim()) {
      setIsSettingsOpen(true);
      setStatus({ 
        isLoading: false, 
        error: 'Vui lòng nhập OpenCode Go API Key trong phần Cài đặt trước khi tiếp tục.', 
        isComplete: false 
      });
      return;
    }

    if (requiresAI && currentProvider === 'deepseek' && !getDeepSeekApiKey().trim()) {
      setIsSettingsOpen(true);
      setStatus({ 
        isLoading: false, 
        error: 'Vui lòng nhập DeepSeek API Key trong phần Cài đặt trước khi tiếp tục.', 
        isComplete: false 
      });
      return;
    }

    if (requiresAI && currentProvider === 'groq' && !getGroqApiKey().trim()) {
      setIsSettingsOpen(true);
      setStatus({ 
        isLoading: false, 
        error: 'Vui lòng nhập Groq API Key trong phần Cài đặt trước khi tiếp tục.', 
        isComplete: false 
      });
      return;
    }

    if (requiresAI && currentProvider === 'openrouter' && !getOpenRouterApiKey().trim()) {
      setIsSettingsOpen(true);
      setStatus({ 
        isLoading: false, 
        error: 'Vui lòng nhập OpenRouter API Key trong phần Cài đặt trước khi tiếp tục.', 
        isComplete: false 
      });
      return;
    }

    setStatus({ isLoading: true, error: null, isComplete: false });

    try {
      if (mode === 'quiz') {
        setQuestions([]);
        setUserAnswers({});
        setBatchStartIndex(0);
        setEvaluation(null);
        setCorrectedQuestionKeys(new Set());

        if (hasBank) {
          await generateQuizFromBank();
        } else {
          // Fetch historical context for the topic to personalize the quiz
          const historyContext = await getTopicContext(topic);
          
          // Fetch existing topics to help AI merge similar topics
          const existingProgress = await getTopicProgress();
          const existingTopics = existingProgress.map(p => p.topic);
          
          const data = await generateQuizQuestions(topic, useSearch, historyContext, existingTopics, quizFormat, documentParsedText);
          
          setStandardizedTopic(data.standardizedTopic);
          setQuestions(data.questions);
          setIsReviewMode(false);
        }
      } else if (mode === 'study') {
        setStudyMaterial(null);
        const data = await generateStudyMaterial(topic, documentParsedText);
        setStudyMaterial(data);
      } else if (mode === 'algorithm') {
        setAlgoData(null);
        const data = await generateAlgorithmQuiz(topic);
        setAlgoData(data);
      }
      setStatus({ isLoading: false, error: null, isComplete: true });
    } catch (err) {
      setStatus({ 
        isLoading: false, 
        error: err instanceof Error ? err.message : "Có lỗi xảy ra", 
        isComplete: false 
      });
    }
  };

  const handleAnswer = async (qIndex: number, answer: number | string, isCorrect: boolean) => {
    setUserAnswers(prev => ({ ...prev, [qIndex]: answer }));
    const question = questions[qIndex];
    if (!question) return;

    if (isCorrect) {
      setCorrectedQuestionKeys(prev => {
        const next = new Set(prev);
        questionKeys(question).forEach(key => next.add(key));
        (question.correctionKeys || []).forEach(key => next.add(key));
        return next;
      });
    }

    try {
      if (isReviewMode) {
        if (isCorrect && question.id) {
          await removeIncorrectQuestion(question.id);
        }
      } else {
        // Updates progress and the wrong-answer bank; a correct answer removes
        // the question from the bank, a wrong answer updates the existing entry.
        await saveQuestionResult(standardizedTopic || topic, question, answer, isCorrect);
      }
    } catch (err) {
      // Don't let a storage failure break the quiz flow.
      console.error('Lỗi khi lưu kết quả câu hỏi:', err);
    }
  };

  const handleEvaluate = async () => {
    setEvalLoading(true);
    try {
      const currentBatchQuestions = questions.slice(batchStartIndex);
      const currentBatchAnswers: Record<number, number | string> = {};
      currentBatchQuestions.forEach((_, relativeIndex) => {
        const originalIndex = batchStartIndex + relativeIndex;
        if (userAnswers[originalIndex] !== undefined) {
          currentBatchAnswers[relativeIndex] = userAnswers[originalIndex];
        }
      });

      const result = await evaluateQuizPerformance(standardizedTopic || topic, currentBatchQuestions, currentBatchAnswers);
      setEvaluation(result);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    } catch (err) {
      console.error(err);
      alert("Không thể đánh giá lúc này, vui lòng thử lại.");
    } finally {
      setEvalLoading(false);
    }
  };

  const normalizeComparable = (value: string): string =>
    (value || '').toLowerCase().replace(/\s+/g, ' ').trim();

  const questionKeys = (question: { sourceNumber?: number; sourceFile?: string; question: string }): string[] => {
    const keys: string[] = [];
    if (typeof question.sourceNumber === 'number') {
      keys.push(`src:${question.sourceNumber}|${question.sourceFile || ''}`);
    }
    keys.push(`txt:${normalizeComparable(question.question)}`);
    return keys;
  };

  const questionKey = (question: { sourceNumber?: number; sourceFile?: string; question: string }): string =>
    questionKeys(question)[0] || '';

  const isAnswerWrong = (question: QuizQuestion, answer: number | string | undefined): boolean => {
    if (answer === undefined || answer === null) return false;

    if (question.type === 'short_answer') {
      const expected = normalizeComparable(question.correctTextAnswer || '');
      const actual = normalizeComparable(String(answer));
      return expected !== '' && actual !== expected;
    }

    if (question.type === 'true_false' && question.trueFalseQueries) {
      if (typeof answer !== 'string') return true;
      try {
        const parsed = JSON.parse(answer) as Record<string, boolean | null>;
        return question.trueFalseQueries.some((query, index) => parsed[index] !== query.isTrue);
      } catch {
        return true;
      }
    }

    return answer !== question.correctAnswerIndex;
  };

  const reshuffleQuestion = (question: QuizQuestion): QuizQuestion => {
    if (
      question.type === 'multiple_choice' &&
      Array.isArray(question.options) &&
      question.options.length > 1 &&
      typeof question.correctAnswerIndex === 'number'
    ) {
      const unique = new Set(question.options.map(normalizeComparable)).size === question.options.length;
      if (unique) {
        const correctText = question.options[question.correctAnswerIndex];
        const options = shuffleArray(question.options);
        return { ...question, options, correctAnswerIndex: options.indexOf(correctText) };
      }
    }
    return { ...question };
  };

  const collectWrongQuestions = async (): Promise<QuizQuestion[]> => {
    let saved: IncorrectQuestion[] = [];
    try {
      saved = await getIncorrectQuestions(standardizedTopic || topic || '');
    } catch (error) {
      console.warn('Không đọc được danh sách câu sai:', error);
    }

    const savedByKey = new Map<string, IncorrectQuestion>();
    const savedBySource = new Map<number, IncorrectQuestion>();
    for (const item of saved) {
      savedByKey.set(questionKey(item), item);
      if (typeof item.sourceNumber === 'number') {
        savedBySource.set(item.sourceNumber, item);
      }
    }

    const seen = new Set<string>();
    const result: QuizQuestion[] = [];
    const add = (question: QuizQuestion) => {
      const key = questionKey(question);
      if (!key || seen.has(key)) return;
      seen.add(key);
      result.push(question);
    };

    // Wrong answers from the current session (including saved ids for removal).
    questions.forEach((question, index) => {
      if (!isAnswerWrong(question, userAnswers[index])) return;
      const isCorrected = questionKeys(question).some(key => correctedQuestionKeys.has(key)) ||
        (question.correctionKeys || []).some(key => correctedQuestionKeys.has(key));
      if (isCorrected) return;

      const savedMatch = (typeof question.sourceNumber === 'number'
        ? savedBySource.get(question.sourceNumber)
        : undefined) || savedByKey.get(questionKey(question));
      add({ ...question, id: question.id || savedMatch?.id });
    });

    // Wrong answers persisted from previous sessions.
    saved.forEach(item => add({
      id: item.id,
      type: item.type,
      question: item.question,
      options: item.options,
      correctAnswerIndex: item.correctAnswerIndex,
      correctTextAnswer: item.correctTextAnswer,
      trueFalseQueries: item.trueFalseQueries,
      explanation: item.explanation,
      sourceNumber: item.sourceNumber,
      sourceFile: item.sourceFile
    }));

    return result;
  };

  const handleAddMore = async () => {
    setExtLoading(true);
    setFeynman({ isActive: false, concept: '', messages: [], isLoading: false });
    const nextStartIndex = questions.length;
    try {
      const isImprovement = extConfig.type === 'improvement';
      const targetCount = Math.max(1, extConfig.count);

      if (isImprovement) {
        const wrongPool = await collectWrongQuestions();
        if (wrongPool.length === 0) {
          alert('Chưa có câu sai nào được ghi nhận. Hãy làm quiz trước rồi thử lại.');
          return;
        }

        let result: QuizQuestion[] = [];

        if (questionBank.length > 0) {
          // (B) Re-quiz wrong questions first, then fill with unused bank questions.
          result = wrongPool.slice(0, targetCount).map(q => ({
            ...reshuffleQuestion(q),
            correctionKeys: questionKeys(q)
          }));

          if (result.length < targetCount) {
            const availableIds = questionBank.map(q => q.id);
            const ids = new Set(parseQuestionRanges(bankRangeSpec, availableIds));
            const usedSourceNumbers = new Set(
              questions
                .map(q => q.sourceNumber)
                .filter((n): n is number => typeof n === 'number')
            );
            result.forEach(q => {
              if (typeof q.sourceNumber === 'number') usedSourceNumbers.add(q.sourceNumber);
            });

            const pool = questionBank.filter(q => ids.has(q.id) && !usedSourceNumbers.has(q.id));
            const fillers = pickRandomQuestions(pool, targetCount - result.length);
            result.push(...fillers.map(q => bankQuestionToQuiz(q, undefined, bankSourceName)));
          }
        } else {
          // AI mode: verified variants for multiple-choice wrong answers; if a
          // variant fails verification, the verified original is reused instead.
          const mcWrong = wrongPool
            .filter(q =>
              q.type === 'multiple_choice' &&
              Array.isArray(q.options) &&
              q.options.length >= 2 &&
              typeof q.correctAnswerIndex === 'number'
            )
            .slice(0, targetCount);

          let variants: Record<number, VerifiedVariant> = {};
          if (mcWrong.length > 0) {
            variants = await generateVerifiedVariants(
              mcWrong.map(q => ({
                question: q.question,
                options: q.options || [],
                correctAnswerIndex: q.correctAnswerIndex ?? 0,
                explanation: q.explanation
              })),
              extConfig.difficulty
            );
          }

          result = mcWrong.map((q, index) => {
            const variant = variants[index];
            if (!variant) return { ...reshuffleQuestion(q), correctionKeys: questionKeys(q) };
            return {
              type: 'multiple_choice' as const,
              question: variant.question,
              options: variant.options,
              correctAnswerIndex: variant.correctAnswerIndex,
              explanation: variant.explanation || q.explanation,
              id: q.id,
              sourceNumber: q.sourceNumber,
              sourceFile: q.sourceFile,
              correctionKeys: questionKeys(q)
            };
          });

          const nonMultipleChoice = wrongPool
            .filter(q =>
              !(q.type === 'multiple_choice' &&
                Array.isArray(q.options) &&
                q.options.length >= 2 &&
                typeof q.correctAnswerIndex === 'number')
            )
            .slice(0, Math.max(0, targetCount - result.length));
          result.push(...nonMultipleChoice.map(q => ({
            ...reshuffleQuestion(q),
            correctionKeys: questionKeys(q)
          })));
        }

        if (result.length === 0) {
          alert('Không thể tạo câu hỏi cải thiện lúc này.');
          return;
        }

        setQuestions(prev => [...prev, ...result]);
        setBatchStartIndex(nextStartIndex);
        setEvaluation(null);
        return;
      }

      // "Tương tự" mode
      if (questionBank.length > 0) {
        const availableIds = questionBank.map(q => q.id);
        const ids = new Set(parseQuestionRanges(bankRangeSpec, availableIds));
        const used = new Set(
          questions
            .map(q => q.sourceNumber)
            .filter((n): n is number => typeof n === 'number')
        );
        const pool = questionBank.filter(q => ids.has(q.id) && !used.has(q.id));

        if (pool.length === 0) {
          alert('Bạn đã dùng hết câu trong phạm vi đã chọn. Hãy mở rộng phạm vi câu hoặc xoá bớt câu đã làm.');
          return;
        }

        const selected = pickRandomQuestions(pool, Math.min(targetCount, pool.length));
        let overrides: Record<number, { question: string; explanation: string }> = {};
        if (bankMode === 'paraphrase') {
          overrides = await paraphraseBankQuestions(selected.map(q => ({
            id: q.id,
            question: q.question,
            options: q.options,
            correctAnswerIndex: q.correctAnswerIndex
          })));
        }

        const newQuestions = selected.map(q => bankQuestionToQuiz(q, overrides[q.id], bankSourceName));
        setQuestions(prev => [...prev, ...newQuestions]);
        setBatchStartIndex(nextStartIndex);
        setEvaluation(null);
        return;
      }

      const newQuestions = await generateMoreQuestions(
        topic,
        questions,
        targetCount,
        extConfig.difficulty,
        extConfig.type,
        evaluation?.weaknesses,
        useSearch,
        quizFormat,
        documentParsedText
      );
      setQuestions(prev => [...prev, ...newQuestions]);
      setBatchStartIndex(nextStartIndex);
      setEvaluation(null);
    } catch (err) {
      console.error('Add more error:', err);
      alert("Không thể tạo thêm câu hỏi, vui lòng thử lại.");
    } finally {
      setExtLoading(false);
    }
  };

  const handleReset = () => {
    setTopic('');
    setReferenceDocument(null);
    setDocumentParsedText('');
    setFeynman({ isActive: false, concept: '', messages: [], isLoading: false });
    if (mode === 'quiz') {
      setQuestions([]);
      setUserAnswers({});
      setBatchStartIndex(0);
      setEvaluation(null);
      setCorrectedQuestionKeys(new Set());
    } else if (mode === 'study') {
      setStudyMaterial(null);
    } else {
        setAlgoData(null);
    }
    setStatus({ isLoading: false, error: null, isComplete: false });
  };

  const getScoreColor = (score: number, total: number) => {
    if (total === 0) return 'text-gray-600';
    const percentage = (score / total) * 100;
    if (percentage >= 80) return 'text-green-600';
    if (percentage >= 50) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBg = (score: number, total: number) => {
    if (total === 0) return 'bg-gray-200';
    const percentage = (score / total) * 100;
    if (percentage >= 80) return 'bg-green-500';
    if (percentage >= 50) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const showInput = (mode === 'quiz' && questions.length === 0) 
                  || (mode === 'study' && !studyMaterial)
                  || (mode === 'algorithm' && !algoData);

  // Compute logic for current batch display (Quiz Mode)
  const currentBatchQuestions = questions.slice(batchStartIndex);
  const currentBatchAnsweredCount = currentBatchQuestions.reduce((count, _, idx) => {
    const absoluteIdx = batchStartIndex + idx;
    return userAnswers[absoluteIdx] !== undefined ? count + 1 : count;
  }, 0);
  const isBatchComplete = currentBatchQuestions.length > 0 && currentBatchAnsweredCount === currentBatchQuestions.length;

  const handleStartFeynman = (concept: string) => {
    setFeynman({
      isActive: true,
      concept,
      messages: [
        {
          role: 'assistant',
          content: `Chào bạn! Tôi rất muốn nghe bạn giải thích về khái niệm "${concept}". Hãy tưởng tượng tôi là một đứa trẻ 5 tuổi và giải thích nó một cách đơn giản nhất nhé!`,
          timestamp: Date.now()
        }
      ],
      isLoading: false
    });
    setTimeout(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 100);
  };

  const handleStartReview = (reviewTopic: string, reviewQs: any[]) => {
    setMode('quiz');
    setIsReviewMode(true);
    setStandardizedTopic(reviewTopic);
    setTopic(reviewTopic);
    const mappedQs: QuizQuestion[] = reviewQs.map(q => ({
      id: q.id,
      question: q.question ?? '',
      type: q.type,
      options: q.options,
      correctAnswerIndex: q.correctAnswerIndex,
      correctTextAnswer: q.correctTextAnswer,
      trueFalseQueries: q.trueFalseQueries,
      explanation: q.explanation ?? '',
      sourceNumber: q.sourceNumber,
      sourceFile: q.sourceFile,
      hasMathGraph: q.hasMathGraph,
      mathGraphConfig: q.mathGraphConfig
    }));
    setQuestions(mappedQs);
    setUserAnswers({});
    setBatchStartIndex(0);
    setEvaluation(null);
    setCorrectedQuestionKeys(new Set());
  };

  const handleSendFeynmanMessage = async (content: string) => {
    const newUserMessage: ChatMessage = {
      role: 'user',
      content,
      timestamp: Date.now()
    };

    const updatedMessages = [...feynman.messages, newUserMessage];
    setFeynman(prev => ({ ...prev, messages: updatedMessages, isLoading: true }));

    try {
      const aiResponse = await chatWithAI(updatedMessages, feynman.concept);
      const newAiMessage: ChatMessage = {
        role: 'assistant',
        content: aiResponse,
        timestamp: Date.now()
      };
      setFeynman(prev => ({
        ...prev,
        messages: [...prev.messages, newAiMessage],
        isLoading: false
      }));
    } catch (err) {
      alert("Lỗi khi trò chuyện với AI.");
      setFeynman(prev => ({ ...prev, isLoading: false }));
    }
  };

  const bankAvailableIds = questionBank.map(q => q.id);
  const bankSelectedQuestionCount = questionBank.length > 0
    ? parseQuestionRanges(bankRangeSpec, bankAvailableIds).length
    : 0;
  const hasBankForSubmit = mode === 'quiz' && questionBank.length > 0;

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        {!feynman.isActive && (
          <div className="text-center mb-10 relative">
            <div className="absolute top-0 right-0 flex items-center gap-2 sm:gap-3">
              <button
                id="open-model-settings-btn"
                onClick={() => setIsSettingsOpen(true)}
                className={`group flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-full shadow-sm border font-medium text-sm transition-all hover:shadow ${
                  currentProvider === 'opencode'
                    ? 'border-emerald-200 hover:border-emerald-300'
                    : currentProvider === 'deepseek'
                    ? 'border-blue-200 hover:border-blue-300'
                    : currentProvider === 'groq'
                    ? 'border-orange-200 hover:border-orange-300'
                    : currentProvider === 'openrouter'
                    ? 'border-violet-200 hover:border-violet-300'
                    : 'border-gray-200 hover:border-indigo-300'
                }`}
                title={`Cài đặt Model AI (${currentProvider === 'opencode' ? 'OpenCode Go' : currentProvider === 'deepseek' ? 'DeepSeek' : currentProvider === 'groq' ? 'Groq' : currentProvider === 'openrouter' ? 'OpenRouter' : 'Gemini'})`}
              >
                <div className={`p-1 rounded-full transition-colors ${
                  currentProvider === 'opencode'
                    ? 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white'
                    : currentProvider === 'deepseek'
                    ? 'bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white'
                    : currentProvider === 'groq'
                    ? 'bg-orange-50 text-orange-600 group-hover:bg-orange-600 group-hover:text-white'
                    : currentProvider === 'openrouter'
                    ? 'bg-violet-50 text-violet-600 group-hover:bg-violet-600 group-hover:text-white'
                    : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'
                }`}>
                  {currentProvider === 'opencode' ? (
                    <Brain className="w-3.5 h-3.5" />
                  ) : currentProvider === 'deepseek' ? (
                    <Cpu className="w-3.5 h-3.5" />
                  ) : currentProvider === 'groq' ? (
                    <Rocket className="w-3.5 h-3.5" />
                  ) : currentProvider === 'openrouter' ? (
                    <Globe className="w-3.5 h-3.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-left">
                  <span className="text-[11px] font-semibold text-slate-400 hidden md:inline">
                    {currentProvider === 'opencode' ? 'OpenCode:' : currentProvider === 'deepseek' ? 'DeepSeek:' : currentProvider === 'groq' ? 'Groq:' : currentProvider === 'openrouter' ? 'OpenRouter:' : 'Gemini:'}
                  </span>
                  <span className={`font-mono text-xs font-bold max-w-[130px] sm:max-w-[170px] truncate ${
                    currentProvider === 'opencode' 
                      ? 'text-emerald-900' 
                      : currentProvider === 'deepseek' 
                      ? 'text-blue-900' 
                      : currentProvider === 'groq'
                      ? 'text-orange-900'
                      : currentProvider === 'openrouter'
                      ? 'text-violet-900'
                      : 'text-slate-800'
                  }`}>
                    {currentModel}
                  </span>
                </div>
                <Settings className={`w-3.5 h-3.5 text-slate-400 transition-colors ${
                  currentProvider === 'opencode'
                    ? 'group-hover:text-emerald-600'
                    : currentProvider === 'deepseek'
                    ? 'group-hover:text-blue-600'
                    : currentProvider === 'groq'
                    ? 'group-hover:text-orange-600'
                    : currentProvider === 'openrouter'
                    ? 'group-hover:text-violet-600'
                    : 'group-hover:text-indigo-600'
                }`} />
              </button>
            </div>
          </div>
        )}

        {/* Feynman Chat Mode */}
        {feynman.isActive && (
          <div className="mb-10 animate-fade-in">
            <FeynmanChat 
              concept={feynman.concept}
              messages={feynman.messages}
              isLoading={feynman.isLoading}
              onSendMessage={handleSendFeynmanMessage}
              onBack={() => setFeynman(prev => ({ ...prev, isActive: false }))}
            />
          </div>
        )}

        {/* Mode Switcher */}
        {!feynman.isActive && (
          <div className="flex justify-center mb-10">
            <div className="bg-white p-1.5 rounded-xl shadow-sm border border-gray-200 flex flex-wrap justify-center gap-1 sm:gap-0 sm:inline-flex">
              <button
                onClick={() => handleModeChange('quiz')}
                className={`px-6 sm:px-8 py-3 rounded-lg text-base font-medium transition-all duration-200 ${
                  mode === 'quiz' 
                    ? 'bg-indigo-600 text-white shadow-md' 
                    : 'text-gray-500 hover:text-indigo-600 hover:bg-gray-50'
                }`}
              >
                📝 Trắc nghiệm
              </button>
              <button
                onClick={() => handleModeChange('knowledge_map')}
                className={`px-6 sm:px-8 py-3 rounded-lg text-base font-medium transition-all duration-200 ${
                  mode === 'knowledge_map' 
                    ? 'bg-rose-600 text-white shadow-md' 
                    : 'text-gray-500 hover:text-rose-600 hover:bg-gray-50'
                }`}
              >
                🗺️ Bản đồ tri thức
              </button>
            </div>
          </div>
        )}

        {/* Search/Input Section */}
        {showInput && !feynman.isActive && (
          <div className="bg-white rounded-2xl shadow-xl p-8 sm:p-12 mb-10 transition-all duration-300">
            <form onSubmit={handleSubmit} className="space-y-8">
              <div>
                <label htmlFor="topic" className="block text-lg font-medium text-gray-700 mb-3">
                    {mode === 'quiz' && "Chủ đề trắc nghiệm?"}
                    {mode === 'study' && "Chủ đề bạn muốn học?"}
                    {mode === 'algorithm' && "Tên thuật toán hoặc dạng bài (để trống nếu muốn ngẫu nhiên)"}
                </label>
                <div className="relative rounded-md shadow-sm">
                  <input
                    type="text"
                    name="topic"
                    id="topic"
                    disabled={status.isLoading}
                    className={`block w-full rounded-xl pl-5 pr-12 py-4 text-xl shadow-sm border focus:ring-2 transition-colors
                      ${mode === 'quiz' ? 'focus:border-indigo-500 focus:ring-indigo-500 border-gray-300' : ''}
                      ${mode === 'study' ? 'focus:border-teal-500 focus:ring-teal-500 border-gray-300' : ''}
                      ${mode === 'algorithm' ? 'focus:border-slate-500 focus:ring-slate-500 border-gray-300' : ''}
                    `}
                    placeholder={
                        mode === 'quiz' ? "Ví dụ: Lịch sử Việt Nam, Javascript..." :
                        mode === 'study' ? "Ví dụ: Cách mạng công nghiệp 4.0, Nguyên lý kế toán..." :
                        "Ví dụ: Bubble Sort, Binary Search (Để trống = Ngẫu nhiên)"
                    }
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                  />
                </div>
                {(mode === 'quiz' || mode === 'study') && (
                  <div className="mt-4 p-4 border border-indigo-100 bg-indigo-50/30 rounded-xl space-y-3">
                     <div className="flex items-center justify-between">
                       <p className="text-sm font-semibold text-gray-700 flex items-center gap-1.5">
                         <FileText className="w-4 h-4 text-indigo-600" />
                         Tài liệu tham khảo (Tùy chọn)
                       </p>
                       {referenceDocument && (
                         <button
                           type="button"
                           onClick={handleRemoveDocument}
                           className="text-xs text-red-600 hover:text-red-700 font-medium flex items-center gap-1 px-2 py-1 hover:bg-red-50 rounded-md transition-colors"
                         >
                           <Trash2 className="w-3.5 h-3.5" />
                           Xóa file
                         </button>
                       )}
                     </div>
                     <p className="text-xs text-gray-500">
                       Hỗ trợ định dạng <strong>.pdf</strong>, <strong>.docx</strong>, <strong>.txt</strong>, <strong>.md</strong>, <strong>.csv</strong> để AI tạo ma trận đề hoặc trích xuất kiến thức chuẩn xác.
                     </p>
                     
                     <input 
                       type="file" 
                       accept=".pdf,.docx,.txt,.md,.csv"
                       disabled={status.isLoading || isParsingDoc}
                       onChange={handleFileUpload}
                       className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer disabled:opacity-50"
                     />

                     {isParsingDoc && (
                       <div className="flex items-center gap-2 text-xs text-indigo-700 bg-indigo-50 px-3 py-2 rounded-lg border border-indigo-200 animate-pulse">
                         <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                         <span>Đang xử lý và trích xuất nội dung từ tài liệu...</span>
                       </div>
                     )}

                     {referenceDocument && !isParsingDoc && (
                       <div className="flex items-center justify-between text-xs text-emerald-700 bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200">
                         <span className="flex items-center gap-1.5 font-medium truncate">
                           <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                           Đã nạp: <strong className="font-semibold">{referenceDocument.name}</strong>
                         </span>
                         <span className="text-[11px] text-emerald-600 font-mono flex-shrink-0 ml-2">
                           ~{documentParsedText.split(/\s+/).filter(Boolean).length.toLocaleString()} từ
                         </span>
                       </div>
                     )}
                     {questionBank.length > 0 && !isParsingDoc && (
                       <div className="mt-1 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
                         <div className="flex items-start justify-between gap-3">
                           <div>
                             <p className="text-sm font-bold text-emerald-900">
                               📚 Ngân hàng câu hỏi: {questionBank.length} câu
                             </p>
                             <p className="text-xs text-emerald-700 mt-0.5">
                               {bankSourceName || 'Đã lưu trong trình duyệt'} · đáp án lấy trực tiếp từ tài liệu
                             </p>
                           </div>
                           <button
                             type="button"
                             onClick={handleRemoveDocument}
                             className="text-xs text-red-600 hover:text-red-700 font-medium flex items-center gap-1 px-2 py-1 hover:bg-red-50 rounded-md transition-colors flex-shrink-0"
                           >
                             <Trash2 className="w-3.5 h-3.5" />
                             Xoá ngân hàng
                           </button>
                         </div>

                         <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                           <label className="text-xs font-semibold text-gray-700">
                             Phạm vi câu
                             <input
                               type="text"
                               value={bankRangeSpec}
                               onChange={(e) => setBankRangeSpec(e.target.value)}
                               disabled={status.isLoading}
                               placeholder="VD: 1-100, 201-262"
                               className="mt-1 w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm font-normal outline-none focus:ring-2 focus:ring-emerald-400 disabled:opacity-50"
                             />
                             <span className="mt-1 block text-[11px] font-normal text-gray-500">
                               Để trống = tất cả. Hỗ trợ "1-100, 201-262".
                             </span>
                           </label>
                           <label className="text-xs font-semibold text-gray-700">
                             Số câu mỗi lượt
                             <input
                               type="number"
                               min={1}
                               max={Math.max(1, bankSelectedQuestionCount)}
                               value={bankCount}
                               onChange={(e) => setBankCount(Math.max(1, Math.min(Number(e.target.value) || 1, Math.max(1, bankSelectedQuestionCount))))}
                               disabled={status.isLoading}
                               className="mt-1 w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm font-normal outline-none focus:ring-2 focus:ring-emerald-400 disabled:opacity-50"
                             />
                             <span className={`mt-1 block text-[11px] font-normal ${bankSelectedQuestionCount === 0 ? 'text-red-600' : 'text-gray-500'}`}>
                               {bankSelectedQuestionCount === 0
                                 ? 'Không có câu nào trong phạm vi này.'
                                 : `Có ${bankSelectedQuestionCount} câu trong phạm vi đã chọn.`}
                             </span>
                           </label>
                         </div>

                         <div className="flex flex-col sm:flex-row gap-2 sm:gap-6">
                           <label className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer">
                             <input
                               type="radio"
                               name="bankMode"
                               checked={bankMode === 'exact'}
                               onChange={() => setBankMode('exact')}
                               disabled={status.isLoading}
                               className="mt-1 h-4 w-4 text-emerald-600 focus:ring-emerald-500"
                             />
                             <span><strong>Nguyên văn</strong> — đáp án 100% từ tài liệu, không gọi AI</span>
                           </label>
                           <label className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer">
                             <input
                               type="radio"
                               name="bankMode"
                               checked={bankMode === 'paraphrase'}
                               onChange={() => setBankMode('paraphrase')}
                               disabled={status.isLoading}
                               className="mt-1 h-4 w-4 text-emerald-600 focus:ring-emerald-500"
                             />
                             <span><strong>AI diễn đạt lại</strong> — giữ nguyên đáp án gốc</span>
                           </label>
                         </div>
                         <p className="text-[11px] text-gray-500">
                           Quiz từ ngân hàng luôn là trắc nghiệm; các tuỳ chọn "Loại câu hỏi" và "Google Search" bên dưới không áp dụng.
                         </p>
                       </div>
                     )}
                  </div>
                )}
                {mode === 'quiz' && (
                  <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8 bg-gray-50 p-4 rounded-xl border border-gray-200">
                    <div>
                      <p className="text-sm font-semibold text-gray-600 mb-2">Loại câu hỏi:</p>
                      <div className="flex items-center gap-4">
                        <label className="flex items-center text-md text-gray-700 cursor-pointer">
                          <input
                            type="radio"
                            name="quizFormat"
                            value="multiple_choice"
                            checked={quizFormat === 'multiple_choice'}
                            onChange={() => setQuizFormat('multiple_choice')}
                            disabled={status.isLoading}
                            className="mr-2 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 disabled:opacity-50"
                          />
                          Trắc nghiệm
                        </label>
                        <label className="flex items-center text-md text-gray-700 cursor-pointer">
                          <input
                            type="radio"
                            name="quizFormat"
                            value="short_answer"
                            checked={quizFormat === 'short_answer'}
                            onChange={() => setQuizFormat('short_answer')}
                            disabled={status.isLoading}
                            className="mr-2 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 disabled:opacity-50"
                          />
                          Trả lời ngắn
                        </label>
                        <label className="flex items-center text-md text-gray-700 cursor-pointer">
                          <input
                            type="radio"
                            name="quizFormat"
                            value="true_false"
                            checked={quizFormat === 'true_false'}
                            onChange={() => setQuizFormat('true_false')}
                            disabled={status.isLoading}
                            className="mr-2 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 disabled:opacity-50"
                          />
                          Đúng/Sai
                        </label>
                        <label className="flex items-center text-md text-gray-700 cursor-pointer">
                          <input
                            type="radio"
                            name="quizFormat"
                            value="mixed"
                            checked={quizFormat === 'mixed'}
                            onChange={() => setQuizFormat('mixed')}
                            disabled={status.isLoading}
                            className="mr-2 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 disabled:opacity-50"
                          />
                          Trộn lẫn
                        </label>
                      </div>
                    </div>
                    <div className="sm:border-l sm:border-gray-300 sm:pl-8 sm:py-2 flex flex-col justify-between gap-3">
                       <div>
                         <p className="text-sm font-semibold text-gray-600 mb-2">Tùy chọn khác:</p>
                         <label className="flex items-center text-md text-gray-700 cursor-pointer">
                          <input
                            id="useSearch"
                            name="useSearch"
                            type="checkbox"
                            checked={useSearch}
                            onChange={(e) => setUseSearch(e.target.checked)}
                            disabled={status.isLoading}
                            className="mr-2 h-5 w-5 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded cursor-pointer disabled:opacity-50"
                          />
                          🔍 Google Search
                        </label>
                       </div>

                       <div className="flex items-center gap-2 pt-2 border-t border-gray-100 sm:border-t-0 sm:pt-0">
                         <span className="text-xs text-gray-500 font-medium">Model AI:</span>
                         <button
                           type="button"
                           onClick={() => setIsSettingsOpen(true)}
                           className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono font-semibold transition-colors ${
                             currentProvider === 'opencode'
                               ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                               : currentProvider === 'deepseek'
                               ? 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200'
                               : currentProvider === 'groq'
                               ? 'bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200'
                               : currentProvider === 'openrouter'
                               ? 'bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200'
                               : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200'
                           }`}
                           title="Thay đổi Model AI & Nhà cung cấp"
                         >
                           {currentProvider === 'opencode' ? (
                             <Brain className="w-3.5 h-3.5 text-emerald-600" />
                           ) : currentProvider === 'deepseek' ? (
                             <Cpu className="w-3.5 h-3.5 text-blue-600" />
                           ) : currentProvider === 'groq' ? (
                             <Rocket className="w-3.5 h-3.5 text-orange-600" />
                           ) : currentProvider === 'openrouter' ? (
                             <Globe className="w-3.5 h-3.5 text-violet-600" />
                           ) : (
                             <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                           )}
                           <span className="max-w-[130px] truncate">{currentModel}</span>
                           <span className={`text-[10px] underline ml-1 font-sans ${
                             currentProvider === 'opencode' 
                               ? 'text-emerald-600' 
                               : currentProvider === 'deepseek' 
                               ? 'text-blue-500' 
                               : currentProvider === 'groq'
                               ? 'text-orange-500'
                               : currentProvider === 'openrouter'
                               ? 'text-violet-500'
                               : 'text-indigo-500'
                           }`}>
                             Đổi
                           </span>
                         </button>
                       </div>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={status.isLoading || (mode !== 'algorithm' && !topic.trim() && !hasBankForSubmit)}
                className={`w-full flex justify-center py-4 px-6 border border-transparent rounded-xl shadow-sm text-lg font-bold text-white transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 
                  ${mode === 'quiz' ? 'bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500' : ''}
                  ${mode === 'study' ? 'bg-teal-600 hover:bg-teal-700 focus:ring-teal-500' : ''}
                  ${mode === 'algorithm' ? 'bg-slate-700 hover:bg-slate-800 focus:ring-slate-500' : ''}
                  ${(status.isLoading || (mode !== 'algorithm' && !topic.trim() && !hasBankForSubmit)) ? 'opacity-60 cursor-not-allowed' : ''}
                `}
              >
                {status.isLoading ? (
                  <span className="flex items-center">
                    <svg className="animate-spin -ml-1 mr-3 h-6 w-6 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Đang xử lý...
                  </span>
                ) : (
                   mode === 'quiz' ? (hasBankForSubmit ? 'Tạo quiz từ ngân hàng' : 'Bắt đầu làm bài') :
                   mode === 'study' ? 'Tạo tài liệu học' :
                   'Tạo bài tập thuật toán'
                )}
              </button>
            </form>
          </div>
        )}

        {/* Error State */}
        {status.error && (
          <div className="rounded-xl bg-red-50 p-6 mb-8 border border-red-200">
            <div className="flex">
              <div className="ml-3">
                <h3 className="text-base font-medium text-red-800">Lỗi</h3>
                <div className="mt-2 text-base text-red-700">
                  <p>{status.error}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* QUIZ CONTENT */}
        {mode === 'quiz' && questions.length > 0 && (
          <div className="animate-fade-in-up" ref={quizTopRef}>
             <div className="flex justify-between items-center mb-8 sticky top-0 bg-gray-50 z-10 py-4 shadow-sm px-2">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 truncate max-w-[200px] sm:max-w-md">
                    {isReviewMode ? `Ôn tập: ${standardizedTopic || topic}` : (standardizedTopic || topic)}
                  </h2>
                  <p className="text-base text-gray-500">
                    Đã làm: {currentBatchAnsweredCount}/{currentBatchQuestions.length} câu
                  </p>
                </div>
                <button 
                  onClick={isReviewMode ? () => handleModeChange('knowledge_map') : handleReset}
                  className="text-base text-gray-500 hover:text-red-600 font-medium px-4 py-2 rounded border border-gray-300 hover:border-red-300 bg-white transition-colors"
                >
                  Thoát
                </button>
             </div>

             <div className="space-y-8">
                <ErrorBoundary>
                  {currentBatchQuestions.map((q, relativeIndex) => (
                    <QuizCard 
                      key={batchStartIndex + relativeIndex} 
                      data={q} 
                      index={relativeIndex} 
                      onAnswer={(qIdx, ans, isCorrect) => handleAnswer(batchStartIndex + qIdx, ans, isCorrect)}
                      onFeynmanChallenge={handleStartFeynman}
                    />
                  ))}
                </ErrorBoundary>
             </div>

             {/* Evaluation & Add More */}
             <div className="mt-10 mb-16">
               {!evaluation ? (
                 <div className="text-center">
                   {isBatchComplete ? (
                     <button
                       onClick={handleEvaluate}
                       disabled={evalLoading}
                       className="inline-flex items-center px-10 py-5 border border-transparent text-xl font-bold rounded-full shadow-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all transform hover:scale-105"
                     >
                       {evalLoading ? "Đang phân tích..." : "✨ Xem đánh giá chi tiết"}
                     </button>
                   ) : (
                     <p className="text-gray-500 text-lg italic">Hãy hoàn thành tất cả câu hỏi để xem đánh giá.</p>
                   )}
                 </div>
               ) : (
                 <div ref={bottomRef} className="bg-white rounded-2xl shadow-lg border border-indigo-100 overflow-hidden animate-fade-in">
                    <div className="bg-gradient-to-r from-indigo-600 to-blue-600 px-8 py-6">
                      <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                        📊 Kết quả phân tích (Lượt hiện tại)
                      </h3>
                    </div>
                    
                    <div className="p-8 space-y-10">
                      {/* Score Section with Progress Bar */}
                      <div className="bg-gray-50 p-8 rounded-xl border border-gray-100">
                        <div className="flex justify-between items-end mb-3">
                          <span className="text-gray-600 font-medium text-lg">Độ chính xác</span>
                          <div className="text-right">
                            <span className={`text-5xl font-bold ${getScoreColor(evaluation.score, evaluation.total)}`}>
                              {evaluation.total > 0 ? Math.round((evaluation.score / evaluation.total) * 100) : 0}%
                            </span>
                            <span className="text-gray-500 text-lg ml-3 font-medium">
                              ({evaluation.score}/{evaluation.total} câu đúng)
                            </span>
                          </div>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-6 overflow-hidden">
                          <div 
                            className={`h-6 rounded-full transition-all duration-1000 ease-out ${getScoreBg(evaluation.score, evaluation.total)}`}
                            style={{ width: `${evaluation.total > 0 ? (evaluation.score / evaluation.total) * 100 : 0}%` }}
                          ></div>
                        </div>
                      </div>

                      <div className="grid md:grid-cols-2 gap-10">
                        {/* Strengths */}
                        <div className="bg-green-50/50 p-6 rounded-xl border border-green-100">
                          <h4 className="font-bold text-green-800 text-xl mb-6 flex items-center gap-3">
                            <span className="bg-green-100 p-2 rounded-lg">
                               <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                            </span>
                            Điểm mạnh / Sự tiến bộ
                          </h4>
                          <div className="flex flex-wrap gap-3">
                            {evaluation.strengths.length > 0 ? (
                               evaluation.strengths.map((s, i) => (
                                <span key={i} className="inline-flex items-center px-4 py-2 rounded-full text-base font-medium bg-white text-green-700 border border-green-200 shadow-sm">
                                  {s}
                                </span>
                              ))
                            ) : (
                              <span className="text-gray-500 text-base italic">Chưa phát hiện điểm mạnh rõ rệt.</span>
                            )}
                          </div>
                        </div>

                        {/* Weaknesses */}
                        <div className="bg-orange-50/50 p-6 rounded-xl border border-orange-100">
                          <h4 className="font-bold text-orange-800 text-xl mb-6 flex items-center gap-3">
                            <span className="bg-orange-100 p-2 rounded-lg">
                              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                            </span>
                            Cần cải thiện
                          </h4>
                          <div className="flex flex-wrap gap-3">
                            {evaluation.weaknesses.length > 0 ? (
                              evaluation.weaknesses.map((w, i) => (
                                <span key={i} className="inline-flex items-center px-4 py-2 rounded-full text-base font-medium bg-white text-orange-700 border border-orange-200 shadow-sm">
                                  {w}
                                </span>
                              ))
                            ) : (
                              <span className="text-gray-500 text-base italic">Tuyệt vời! Không có điểm yếu lớn.</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Advice */}
                      <div className="bg-blue-50 p-8 rounded-xl border border-blue-100 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-6 opacity-10">
                           <svg className="w-32 h-32 text-blue-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H8c0-2.21 1.79-4 4-4s4 1.79 4 4c0 .88-.36 1.68-.93 2.25z"/></svg>
                        </div>
                        <h4 className="font-bold text-blue-900 text-lg mb-3 flex items-center gap-2 relative z-10">
                          💡 Lời khuyên dành cho bạn
                        </h4>
                        <p className="text-blue-800 text-xl leading-relaxed relative z-10 font-medium">
                          {evaluation.advice}
                        </p>
                      </div>

                      {/* Feynman Challenge Section - Hidden to save tokens */}
                      {/* 
                      <div className="bg-indigo-50 p-8 rounded-xl border border-indigo-100">
                        <h4 className="font-bold text-indigo-900 text-xl mb-4 flex items-center gap-2">
                          🎓 Thử thách Kỹ thuật Feynman
                        </h4>
                        <p className="text-indigo-800 mb-6">
                          Để hiểu sâu hơn, hãy thử giải thích một trong các khái niệm sau cho AI (như thể giải thích cho một đứa trẻ):
                        </p>
                        <div className="flex flex-wrap gap-3">
                          {evaluation.weaknesses.length > 0 ? (
                            evaluation.weaknesses.map((w, i) => (
                              <button
                                key={i}
                                onClick={() => handleStartFeynman(w)}
                                className="bg-white hover:bg-indigo-600 hover:text-white text-indigo-700 px-5 py-3 rounded-xl border border-indigo-200 shadow-sm transition-all font-medium flex items-center gap-2"
                              >
                                <span>Giải thích về: {w}</span>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
                              </button>
                            ))
                          ) : (
                            <button
                              onClick={() => handleStartFeynman(topic)}
                              className="bg-white hover:bg-indigo-600 hover:text-white text-indigo-700 px-5 py-3 rounded-xl border border-indigo-200 shadow-sm transition-all font-medium flex items-center gap-2"
                            >
                              <span>Giải thích về chủ đề: {topic}</span>
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
                            </button>
                          )}
                        </div>
                      </div>
                      */}

                      <hr className="border-gray-200" />

                      {/* Add More Controls / Review Controls */}
                      <div>
                        {isReviewMode ? (
                          <div className="flex flex-col sm:flex-row gap-4">
                            <button
                              onClick={() => handleModeChange('knowledge_map')}
                              className="w-full flex justify-center py-4 px-6 border border-transparent rounded-xl shadow-sm text-lg font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                            >
                              Ôn tập chủ đề khác
                            </button>
                            <button
                              onClick={() => handleModeChange('knowledge_map')}
                              className="w-full flex justify-center py-4 px-6 border border-gray-300 rounded-xl shadow-sm text-lg font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                            >
                              Quay lại Bản đồ
                            </button>
                          </div>
                        ) : (
                          <>
                            <h4 className="font-bold text-gray-800 text-lg mb-6">Luyện tập thêm</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-6">
                              <div>
                                <label className="block text-sm font-medium text-gray-500 mb-2">Số lượng</label>
                                <select 
                                  value={extConfig.count}
                                  onChange={(e) => setExtConfig({...extConfig, count: Number(e.target.value)})}
                                  className="block w-full pl-4 pr-10 py-3 text-lg border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 rounded-lg border"
                                >
                                  <option value={5}>5 câu</option>
                                  <option value={10}>10 câu</option>
                                  <option value={20}>20 câu</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-gray-500 mb-2">Độ khó</label>
                                <select 
                                  value={extConfig.difficulty}
                                  onChange={(e) => setExtConfig({...extConfig, difficulty: e.target.value as any})}
                                  className="block w-full pl-4 pr-10 py-3 text-lg border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 rounded-lg border"
                                >
                                  <option value="easy">Dễ hơn</option>
                                  <option value="medium">Tương đương</option>
                                  <option value="hard">Khó hơn</option>
                                </select>
                              </div>
                               <div>
                                <label className="block text-sm font-medium text-gray-500 mb-2">Nội dung</label>
                                <select 
                                  value={extConfig.type}
                                  onChange={(e) => setExtConfig({...extConfig, type: e.target.value as any})}
                                  className="block w-full pl-4 pr-10 py-3 text-lg border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 rounded-lg border"
                                >
                                  <option value="similar">Tương tự</option>
                                  <option value="improvement">Cải thiện điểm yếu</option>
                                </select>
                              </div>
                            </div>

                            <button
                              onClick={handleAddMore}
                              disabled={extLoading}
                              className="w-full flex justify-center py-4 px-6 border border-indigo-600 rounded-xl shadow-sm text-lg font-medium text-indigo-600 bg-white hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                            >
                              {extLoading ? "Đang tạo thêm..." : `+ Thêm ${extConfig.count} câu hỏi mới`}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                 </div>
               )}
             </div>
          </div>
        )}

        {/* STUDY CONTENT */}
        {mode === 'study' && studyMaterial && (
           <div className="animate-fade-in-up">
              <div className="mb-6">
                <button 
                  onClick={handleReset}
                  className="text-base text-gray-500 hover:text-teal-600 font-medium flex items-center gap-1 mb-4"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                  </svg>
                  Quay lại
                </button>
                <StudyView data={studyMaterial} />
              </div>
              
              <div className="text-center mt-12 pb-12">
                 <button
                    onClick={handleReset}
                    className="inline-flex items-center px-8 py-4 border border-transparent text-lg font-medium rounded-lg text-teal-700 bg-teal-100 hover:bg-teal-200 transition-colors"
                  >
                    Học chủ đề khác
                  </button>
              </div>
           </div>
        )}

        {/* KNOWLEDGE MAP CONTENT */}
        {mode === 'knowledge_map' && (
          <div className="animate-fade-in-up">
            <KnowledgeMap onStartReview={handleStartReview} />
          </div>
        )}

        {/* ALGORITHM CONTENT */}
        {mode === 'algorithm' && algoData && (
             <AlgorithmCard data={algoData} onReset={handleReset} />
        )}

        {/* Model Settings Modal */}
        <ModelSettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          onModelChanged={(newModel, provider) => {
            setCurrentModel(newModel);
            if (provider) setCurrentProvider(provider);
          }}
        />
      </div>
    </div>
  );
};

export default App;
