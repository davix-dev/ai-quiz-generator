declare global {
  interface Window {
    Desmos: any;
  }
}

export interface QuizQuestion {
  id?: string;
  type?: 'multiple_choice' | 'short_answer' | 'true_false';
  question: string;
  options?: string[]; // Optional for short_answer
  correctAnswerIndex?: number; // Optional for short_answer
  correctTextAnswer?: string; // For short_answer
  trueFalseQueries?: {
    content: string;
    isTrue: boolean;
    explanation: string;
  }[]; // For true_false
  explanation: string;
  sourceNumber?: number;
  sourceFile?: string;
  correctionKeys?: string[];
  hasMathGraph?: boolean;
  mathGraphConfig?: {
    type: 'function_plot' | 'variation_table';
    expression?: string; // e.g. "x^2 + 2x - 1"
    domain?: [number, number]; // e.g. [-5, 5]
    tableData?: {
      x: string[];
      yPrime: string[];
      y: string[];
    }
  }
}

export interface GenerationState {
  isLoading: boolean;
  error: string | null;
  isComplete: boolean;
}

export interface QuizEvaluation {
  score: number;
  total: number;
  strengths: string[];
  weaknesses: string[];
  advice: string;
}

export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type ExtensionType = 'similar' | 'improvement';

export interface ExtensionConfig {
  count: number;
  difficulty: DifficultyLevel;
  type: ExtensionType;
}

export interface StudySection {
  heading: string;
  content: string; // Markdown-like string with **bold** for highlights
}

export interface StudyMaterial {
  title: string;
  introduction: string;
  sections: StudySection[];
  conclusion: string;
}

// Algorithm Quiz Types
export interface AlgoQuestionItem {
  id: string;
  content: string;
  correct_answer: 'Đ' | 'S';
  explanation: string; // Explanation moved here for specific feedback
}

export interface AlgorithmQuiz {
  algorithm_name: string;
  language: string;
  code_snippet: string;
  questions: AlgoQuestionItem[];
}

export type AppMode = 'quiz' | 'study' | 'algorithm';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface FeynmanState {
  isActive: boolean;
  concept: string;
  messages: ChatMessage[];
  isLoading: boolean;
}

export interface TopicProgress {
  id?: string;
  userId: string;
  topic: string;
  normalizedTopic?: string; // For case-insensitive aggregation
  correctCount: number;
  incorrectCount: number;
  masteryScore: number;
  lastUpdated: string;
}

export interface IncorrectQuestion {
  id?: string;
  userId: string;
  topic: string;
  normalizedTopic?: string; // For case-insensitive querying
  question: string;
  type?: 'multiple_choice' | 'short_answer' | 'true_false';
  options?: string[];
  correctAnswerIndex?: number;
  correctTextAnswer?: string;
  userAnswerIndex?: number;
  userTextAnswer?: string;
  trueFalseQueries?: {
    content: string;
    isTrue: boolean;
    explanation: string;
  }[];
  userTrueFalseAnswers?: Record<number, boolean | null>;
  explanation: string;
  sourceNumber?: number;
  sourceFile?: string;
  hasMathGraph?: boolean;
  mathGraphConfig?: {
    type: 'function_plot' | 'variation_table';
    expression?: string;
    domain?: [number, number];
    tableData?: {
      x: string[];
      yPrime: string[];
      y: string[];
    }
  }
  timestamp: string;
}

export interface GeminiModelInfo {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  inputTokenLimit?: number;
  outputTokenLimit?: number;
  thinking?: boolean;
  category: 'recommended' | 'flash' | 'pro' | 'gemma' | 'other';
}

export type AIProvider = 'gemini' | 'deepseek' | 'opencode' | 'groq' | 'openrouter';

export interface DeepSeekModelInfo {
  id: string;
  displayName: string;
  description: string;
  badge?: string;
  isCustom?: boolean;
}

export interface GroqModelInfo {
  id: string;
  displayName: string;
  description?: string;
  badge?: string;
  isCustom?: boolean;
}

export interface OpenRouterModelInfo {
  id: string;
  displayName: string;
  description?: string;
  badge?: string;
  isCustom?: boolean;
}

export interface OpenCodeModelInfo {
  id: string;
  displayName: string;
  description?: string;
  badge?: string;
  isCustom?: boolean;
}
