import { 
  QuizQuestion, 
  QuizEvaluation, 
  DifficultyLevel, 
  ExtensionType, 
  StudyMaterial, 
  AlgorithmQuiz, 
  GeminiModelInfo,
  AIProvider,
  DeepSeekModelInfo,
  GroqModelInfo,
  OpenRouterModelInfo,
  OpenCodeModelInfo
} from "../types";

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const DEFAULT_DEEPSEEK_MODEL = 'deepseek-flash';
export const DEFAULT_OPENCODE_MODEL = 'deepseek-v4.1-flash';
export const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';
export const DEFAULT_OPENROUTER_MODEL = 'google/gemini-3.8-flash';

export const PROVIDER_STORAGE_KEY = 'ai_quiz_provider';
export const GEMINI_MODEL_STORAGE_KEY = 'ai_quiz_gemini_model';
export const GEMINI_KEY_STORAGE_KEY = 'ai_quiz_gemini_api_key';
export const DEEPSEEK_MODEL_STORAGE_KEY = 'ai_quiz_deepseek_model';
export const DEEPSEEK_KEY_STORAGE_KEY = 'ai_quiz_deepseek_api_key';
export const OPENCODE_MODEL_STORAGE_KEY = 'ai_quiz_opencode_model';
export const OPENCODE_KEY_STORAGE_KEY = 'ai_quiz_opencode_api_key';
export const GROQ_MODEL_STORAGE_KEY = 'ai_quiz_groq_model';
export const GROQ_KEY_STORAGE_KEY = 'ai_quiz_groq_api_key';
export const OPENROUTER_MODEL_STORAGE_KEY = 'ai_quiz_openrouter_model';
export const OPENROUTER_KEY_STORAGE_KEY = 'ai_quiz_openrouter_api_key';

// Provider Getters & Setters
export const getActiveProvider = (): AIProvider => {
  if (typeof window !== 'undefined' && window.localStorage) {
    const saved = localStorage.getItem(PROVIDER_STORAGE_KEY);
    if (saved === 'deepseek' || saved === 'gemini' || saved === 'opencode' || saved === 'groq' || saved === 'openrouter') return saved;
  }
  return 'gemini';
};

export const setActiveProvider = (provider: AIProvider): void => {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(PROVIDER_STORAGE_KEY, provider);
  }
};

// DeepSeek API Key Getters & Setters
export const getDeepSeekApiKey = (): string => {
  if (typeof window !== 'undefined' && window.localStorage) {
    return localStorage.getItem(DEEPSEEK_KEY_STORAGE_KEY) || '';
  }
  return '';
};

export const setDeepSeekApiKey = (apiKey: string): void => {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(DEEPSEEK_KEY_STORAGE_KEY, apiKey.trim());
  }
};

// OpenCode Go API Key Getters & Setters
export const getOpenCodeApiKey = (): string => {
  if (typeof window !== 'undefined' && window.localStorage) {
    return localStorage.getItem(OPENCODE_KEY_STORAGE_KEY) || '';
  }
  return '';
};

export const setOpenCodeApiKey = (apiKey: string): void => {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(OPENCODE_KEY_STORAGE_KEY, apiKey.trim());
  }
};

// Groq API Key Getters & Setters
export const getGroqApiKey = (): string => {
  if (typeof window !== 'undefined' && window.localStorage) {
    return localStorage.getItem(GROQ_KEY_STORAGE_KEY) || '';
  }
  return '';
};

export const setGroqApiKey = (apiKey: string): void => {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(GROQ_KEY_STORAGE_KEY, apiKey.trim());
  }
};

// OpenRouter API Key Getters & Setters
export const getOpenRouterApiKey = (): string => {
  if (typeof window !== 'undefined' && window.localStorage) {
    return localStorage.getItem(OPENROUTER_KEY_STORAGE_KEY) || '';
  }
  return '';
};

export const setOpenRouterApiKey = (apiKey: string): void => {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(OPENROUTER_KEY_STORAGE_KEY, apiKey.trim());
  }
};

export const OPENCODE_SESSION_STORAGE_KEY = 'ai_quiz_opencode_session';

export const getOpenCodeSessionId = (): string => {
  if (typeof window !== 'undefined' && window.localStorage) {
    let sess = localStorage.getItem(OPENCODE_SESSION_STORAGE_KEY);
    if (!sess || !sess.startsWith('ses_')) {
      sess = `ses_${Math.random().toString(36).substring(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem(OPENCODE_SESSION_STORAGE_KEY, sess);
    }
    return sess;
  }
  return `ses_${Date.now().toString(36)}`;
};

// Gemini API Key Getters & Setters
export const getGeminiApiKey = (): string => {
  if (typeof window !== 'undefined' && window.localStorage) {
    return localStorage.getItem(GEMINI_KEY_STORAGE_KEY) || '';
  }
  return '';
};

export const setGeminiApiKey = (apiKey: string): void => {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(GEMINI_KEY_STORAGE_KEY, apiKey.trim());
  }
};

// Gemini Model Getters & Setters
export const getActiveGeminiModel = (): string => {
  if (typeof window !== 'undefined' && window.localStorage) {
    const saved = localStorage.getItem(GEMINI_MODEL_STORAGE_KEY);
    if (saved && saved.trim()) return saved.trim();
  }
  return DEFAULT_GEMINI_MODEL;
};

export const setActiveGeminiModel = (modelId: string): void => {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(GEMINI_MODEL_STORAGE_KEY, modelId.trim());
  }
};

// DeepSeek Model Getters & Setters
export const getActiveDeepSeekModel = (): string => {
  if (typeof window !== 'undefined' && window.localStorage) {
    const saved = localStorage.getItem(DEEPSEEK_MODEL_STORAGE_KEY);
    if (saved && saved.trim()) {
      if (saved.trim() === 'deepseek-v4.1-flash-1017') {
        localStorage.setItem(DEEPSEEK_MODEL_STORAGE_KEY, 'deepseek-flash');
        return 'deepseek-flash';
      }
      return saved.trim();
    }
  }
  return DEFAULT_DEEPSEEK_MODEL;
};

export const setActiveDeepSeekModel = (modelId: string): void => {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(DEEPSEEK_MODEL_STORAGE_KEY, modelId.trim());
  }
};

// OpenCode Model Getters & Setters
export const getActiveOpenCodeModel = (): string => {
  if (typeof window !== 'undefined' && window.localStorage) {
    const saved = localStorage.getItem(OPENCODE_MODEL_STORAGE_KEY);
    if (saved && saved.trim()) {
      return saved.trim();
    }
  }
  return DEFAULT_OPENCODE_MODEL;
};

export const setActiveOpenCodeModel = (modelId: string): void => {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(OPENCODE_MODEL_STORAGE_KEY, modelId.trim());
  }
};

// Groq Model Getters & Setters
export const getActiveGroqModel = (): string => {
  if (typeof window !== 'undefined' && window.localStorage) {
    const saved = localStorage.getItem(GROQ_MODEL_STORAGE_KEY);
    if (saved && saved.trim()) return saved.trim();
  }
  return DEFAULT_GROQ_MODEL;
};

export const setActiveGroqModel = (modelId: string): void => {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(GROQ_MODEL_STORAGE_KEY, modelId.trim());
  }
};

// OpenRouter Model Getters & Setters
export const getActiveOpenRouterModel = (): string => {
  if (typeof window !== 'undefined' && window.localStorage) {
    const saved = localStorage.getItem(OPENROUTER_MODEL_STORAGE_KEY);
    if (saved && saved.trim()) return saved.trim();
  }
  return DEFAULT_OPENROUTER_MODEL;
};

export const setActiveOpenRouterModel = (modelId: string): void => {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(OPENROUTER_MODEL_STORAGE_KEY, modelId.trim());
  }
};

// Current Unified Active Model
export const getActiveModel = (): string => {
  const provider = getActiveProvider();
  if (provider === 'opencode') return getActiveOpenCodeModel();
  if (provider === 'deepseek') return getActiveDeepSeekModel();
  if (provider === 'groq') return getActiveGroqModel();
  if (provider === 'openrouter') return getActiveOpenRouterModel();
  return getActiveGeminiModel();
};

export const setActiveModel = (modelId: string): void => {
  const provider = getActiveProvider();
  if (provider === 'opencode') {
    setActiveOpenCodeModel(modelId);
  } else if (provider === 'deepseek') {
    setActiveDeepSeekModel(modelId);
  } else if (provider === 'groq') {
    setActiveGroqModel(modelId);
  } else if (provider === 'openrouter') {
    setActiveOpenRouterModel(modelId);
  } else {
    setActiveGeminiModel(modelId);
  }
};

// DeepSeek Presets
export const getDeepSeekPresetModels = (): DeepSeekModelInfo[] => {
  return [
    {
      id: 'deepseek-flash',
      displayName: 'DeepSeek Flash (Khuyên dùng)',
      description: 'Model DeepSeek Flash tối ưu tốc độ, sinh câu hỏi và bảng biến thiên cực nhanh.',
      badge: 'Khuyên dùng'
    },
    {
      id: 'deepseek-chat',
      displayName: 'DeepSeek-V3 (Chat)',
      description: 'Mô hình đa năng mạnh mẽ nhất của DeepSeek, xử lý tốt toán học và khoa học.',
      badge: 'Phổ biến'
    },
    {
      id: 'deepseek-reasoner',
      displayName: 'DeepSeek-R1 (Reasoner)',
      description: 'Mô hình tư duy chuỗi suy luận sâu (Chain-of-Thought) cho bài toán hóc búa.',
      badge: 'Suy luận cao cấp'
    }
  ];
};

// OpenCode Go Presets
export const getOpenCodePresetModels = (): OpenCodeModelInfo[] => {
  return [
    {
      id: 'deepseek-v4.1-flash',
      displayName: 'DeepSeek V4.1 Flash',
      description: 'Mô hình Flash thế hệ mới phục vụ qua hạ tầng OpenCode Go cực nhanh.',
      badge: 'Khuyên dùng'
    },
    {
      id: 'kimi-k3',
      displayName: 'Kimi K3',
      description: 'Mô hình Kimi với ngữ cảnh mở rộng và tư duy câu hỏi học thuật xuất sắc.',
      badge: 'Phổ biến'
    },
    {
      id: 'glm-5.3-flash',
      displayName: 'GLM 5.3 Flash',
      description: 'Mô hình GLM tối ưu tốc độ phản hồi tức thì và sinh đề toán chuẩn xác.',
      badge: 'Tốc độ cao'
    },
    {
      id: 'minimax-m3',
      displayName: 'MiniMax M3',
      description: 'Mô hình lý luận mạnh mẽ từ MiniMax, suy luận logic chuyên sâu.',
      badge: 'Lý luận sâu'
    },
    {
      id: 'grok-4.7',
      displayName: 'Grok 4.7',
      description: 'Mô hình Grok 4.7 tư duy đa góc nhìn, hỗ trợ nhiều lĩnh vực.',
      badge: 'Mới nhất'
    }
  ];
};

export const fetchAvailableOpenCodeModels = async (): Promise<OpenCodeModelInfo[]> => {
  try {
    const res = await fetch('/api/opencode/models', {
      headers: getRequestHeaders('opencode'),
    });
    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      return data.map((item: any) => ({
        id: item.id || item.name,
        displayName: item.displayName || item.id || item.name,
        description: item.description || `Mô hình ${item.id} từ OpenCode Go`,
        badge: item.badge || 'OpenCode',
      }));
    }
    return getOpenCodePresetModels();
  } catch (error) {
    console.warn('Lỗi khi fetch models OpenCode từ API server, dùng danh sách dự phòng:', error);
    return getOpenCodePresetModels();
  }
};

// Groq Presets (fallback khi chưa có key / không fetch được danh sách thật)
export const getGroqPresetModels = (): GroqModelInfo[] => {
  return [
    {
      id: 'llama-3.3-70b-versatile',
      displayName: 'Llama 3.3 70B Versatile',
      description: 'Model Groq phổ biến và cân bằng nhất — nhanh, sinh câu hỏi tiếng Việt tốt, hỗ trợ JSON mode.',
      badge: 'Khuyên dùng'
    },
    {
      id: 'llama-3.1-8b-instant',
      displayName: 'Llama 3.1 8B Instant',
      description: 'Nhẹ và cực nhanh, phù hợp tạo quiz nhanh và các tác vụ ngắn.',
      badge: 'Siêu nhanh'
    },
    {
      id: 'openai/gpt-oss-120b',
      displayName: 'GPT OSS 120B',
      description: 'Model mã nguồn mở lớn của OpenAI qua Groq, suy luận mạnh.',
      badge: 'Mạnh'
    },
    {
      id: 'openai/gpt-oss-20b',
      displayName: 'GPT OSS 20B',
      description: 'Bản nhỏ nhẹ của GPT OSS, tốc độ cao cho tác vụ thường ngày.',
      badge: 'Nhẹ'
    },
    {
      id: 'qwen-qwq-32b',
      displayName: 'Qwen QwQ 32B',
      description: 'Model suy luận (reasoning) chuyên sâu, hợp bài toán khó.',
      badge: 'Suy luận'
    },
    {
      id: 'deepseek-r1-distill-llama-70b',
      displayName: 'DeepSeek R1 Distill Llama 70B',
      description: 'Bản distill của DeepSeek R1 qua Groq, tư duy chuỗi dài.',
      badge: 'Suy luận cao cấp'
    },
    {
      id: 'meta-llama/llama-4-scout-17b-16e-instruct',
      displayName: 'Llama 4 Scout 17B',
      description: 'Model Llama 4 Scout ngữ cảnh rất dài, xử lý tài liệu lớn tốt.',
      badge: 'Ngữ cảnh dài'
    },
    {
      id: 'meta-llama/llama-4-maverick-17b-128e-instruct',
      displayName: 'Llama 4 Maverick 17B',
      description: 'Model Llama 4 Maverick mạnh hơn Scout cho tác vụ phức tạp.',
      badge: 'Mạnh'
    }
  ];
};

export const fetchAvailableGroqModels = async (customApiKey?: string): Promise<GroqModelInfo[]> => {
  try {
    const res = await fetch('/api/groq/models', {
      headers: getRequestHeaders('groq', customApiKey),
    });
    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      return data.map((item: any) => ({
        id: item.id || item.name,
        displayName: item.displayName || item.id || item.name,
        description: item.description || `Mô hình ${item.id} từ Groq`,
        badge: item.badge || 'Groq',
      }));
    }
    return getGroqPresetModels();
  } catch (error) {
    console.warn('Lỗi khi fetch models Groq từ API server, dùng danh sách dự phòng:', error);
    return getGroqPresetModels();
  }
};

// OpenRouter Presets (fallback khi chưa fetch được danh sách thật)
export const getOpenRouterPresetModels = (): OpenRouterModelInfo[] => {
  return [
    {
      id: 'google/gemini-3.8-flash',
      displayName: 'Gemini 3.8 Flash (qua OpenRouter)',
      description: 'Cân bằng tốt nhất giữa tốc độ và chất lượng, giá rẻ, sinh câu hỏi tiếng Việt tốt.',
      badge: 'Khuyên dùng'
    },
    {
      id: 'deepseek/deepseek-v4.1-flash',
      displayName: 'DeepSeek V4.1 Flash',
      description: 'Rất rẻ và nhanh, lập luận tốt cho câu hỏi trắc nghiệm.',
      badge: 'Tiết kiệm'
    },
    {
      id: 'openai/gpt-6.2-astra',
      displayName: 'GPT-6.2 Astra',
      description: 'Model mạnh nhất của OpenAI trên OpenRouter, phù hợp đề khó và giải thích dài.',
      badge: 'Mạnh'
    },
    {
      id: 'anthropic/claude-sonnet-5.5',
      displayName: 'Claude Sonnet 5.5',
      description: 'Suy luận và viết tiếng Việt mạch lạc, giải thích đáp án chi tiết.',
      badge: 'Chất lượng cao'
    },
    {
      id: 'qwen/qwen3.8-flash',
      displayName: 'Qwen3.8 Flash',
      description: 'Đa ngôn ngữ tốt, phản hồi nhanh, chi phí thấp.',
      badge: 'Đa ngôn ngữ'
    },
    {
      id: 'moonshotai/kimi-k3',
      displayName: 'Kimi K3',
      description: 'Ngữ cảnh rất dài, hợp xử lý tài liệu lớn.',
      badge: 'Ngữ cảnh dài'
    },
    {
      id: 'z-ai/glm-5.3:free',
      displayName: 'GLM 5.3 (Miễn phí)',
      description: 'Bản miễn phí của GLM 5.3 — dùng thử không tốn phí, tốc độ có thể chậm hơn.',
      badge: 'Miễn phí'
    },
    {
      id: 'x-ai/grok-4.7',
      displayName: 'Grok 4.7',
      description: 'Model mới của xAI, tư duy linh hoạt.',
      badge: 'Mới nhất'
    }
  ];
};

export const fetchAvailableOpenRouterModels = async (customApiKey?: string): Promise<OpenRouterModelInfo[]> => {
  try {
    const res = await fetch('/api/openrouter/models', {
      headers: getRequestHeaders('openrouter', customApiKey),
    });
    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      return data.map((item: any) => ({
        id: item.id || item.name,
        displayName: item.displayName || item.id || item.name,
        description: item.description || `Mô hình ${item.id} từ OpenRouter`,
        badge: item.badge || 'OpenRouter',
      }));
    }
    return getOpenRouterPresetModels();
  } catch (error) {
    console.warn('Lỗi khi fetch models OpenRouter từ API server, dùng danh sách dự phòng:', error);
    return getOpenRouterPresetModels();
  }
};

export const getFallbackModels = (): GeminiModelInfo[] => {
  return [
    {
      id: 'gemini-3.8-flash',
      name: 'models/gemini-3.8-flash',
      displayName: 'Gemini 3.8 Flash (Mặc định)',
      description: 'Model thế hệ mới nhất, tốc độ cực nhanh, tư duy logic và toán học xuất sắc.',
      inputTokenLimit: 1048576,
      outputTokenLimit: 65536,
      thinking: true,
      category: 'recommended'
    },
    {
      id: 'gemini-3.1-pro-preview',
      name: 'models/gemini-3.1-pro-preview',
      displayName: 'Gemini 3.1 Pro Preview',
      description: 'Tư duy chuyên sâu, suy luận đa bước cho các bài tập toán học & đề thi khó.',
      inputTokenLimit: 1048576,
      outputTokenLimit: 65536,
      thinking: true,
      category: 'recommended'
    },
    {
      id: 'gemini-3.1-flash-lite',
      name: 'models/gemini-3.1-flash-lite',
      displayName: 'Gemini 3.1 Flash Lite',
      description: 'Phiên bản siêu nhẹ, độ trễ cực thấp cho các câu hỏi nhanh.',
      inputTokenLimit: 1048576,
      outputTokenLimit: 65536,
      thinking: false,
      category: 'recommended'
    },
    {
      id: 'gemini-flash-latest',
      name: 'models/gemini-flash-latest',
      displayName: 'Gemini Flash Latest',
      description: 'Bản Flash ổn định được cập nhật liên tục.',
      inputTokenLimit: 1048576,
      outputTokenLimit: 65536,
      thinking: true,
      category: 'recommended'
    },
    {
      id: 'gemini-2.5-flash',
      name: 'models/gemini-2.5-flash',
      displayName: 'Gemini 2.5 Flash',
      description: 'Bản Flash 2.5 ổn định, hỗ trợ ngữ cảnh 1M tokens.',
      inputTokenLimit: 1048576,
      outputTokenLimit: 65536,
      thinking: true,
      category: 'flash'
    },
    {
      id: 'gemini-2.5-pro',
      name: 'models/gemini-2.5-pro',
      displayName: 'Gemini 2.5 Pro',
      description: 'Bản Pro 2.5 ổn định cho phân tích điểm mạnh yếu chuyên sâu.',
      inputTokenLimit: 1048576,
      outputTokenLimit: 65536,
      thinking: true,
      category: 'pro'
    }
  ];
};

export const fetchAvailableModels = async (customApiKey?: string): Promise<GeminiModelInfo[]> => {
  try {
    const res = await fetch('/api/models', {
      headers: getRequestHeaders('gemini', customApiKey),
    });
    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      return data as GeminiModelInfo[];
    }
    return getFallbackModels();
  } catch (error) {
    console.warn('Lỗi khi fetch models từ API server, dùng danh sách dự phòng:', error);
    return getFallbackModels();
  }
};

const getRequestHeaders = (customProvider?: AIProvider, customApiKey?: string): Record<string, string> => {
  const provider = customProvider || getActiveProvider();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-ai-provider': provider,
  };

  if (provider === 'opencode') {
    const key = customApiKey !== undefined ? customApiKey : getOpenCodeApiKey();
    headers['x-opencode-api-key'] = key;
    headers['x-opencode-session'] = getOpenCodeSessionId();
  } else if (provider === 'deepseek') {
    const key = customApiKey !== undefined ? customApiKey : getDeepSeekApiKey();
    headers['x-deepseek-api-key'] = key;
  } else if (provider === 'groq') {
    const key = customApiKey !== undefined ? customApiKey : getGroqApiKey();
    headers['x-groq-api-key'] = key;
  } else if (provider === 'openrouter') {
    const key = customApiKey !== undefined ? customApiKey : getOpenRouterApiKey();
    headers['x-openrouter-api-key'] = key;
  } else if (provider === 'gemini') {
    const key = customApiKey !== undefined ? customApiKey : getGeminiApiKey();
    if (key.trim()) {
      headers['x-gemini-api-key'] = key.trim();
    }
  }

  return headers;
};

export const testModelConnection = async (
  modelId: string, 
  customProvider?: AIProvider, 
  customApiKey?: string
): Promise<{ success: boolean; latencyMs: number; error?: string }> => {
  const startTime = Date.now();
  try {
    const res = await fetch('/api/models/test', {
      method: 'POST',
      headers: getRequestHeaders(customProvider, customApiKey),
      body: JSON.stringify({ modelId }),
    });
    const data = await res.json();
    return data;
  } catch (err: any) {
    const latencyMs = Date.now() - startTime;
    return { success: false, latencyMs, error: err?.message || 'Lỗi kết nối tới server.' };
  }
};

export const generateQuizQuestions = async (
  topic: string, 
  useSearch: boolean = false,
  historyContext?: any,
  existingTopics?: string[],
  quizFormat: 'multiple_choice' | 'short_answer' | 'mixed' | 'true_false' = 'multiple_choice',
  documentContext: string = ''
): Promise<{ standardizedTopic: string, questions: QuizQuestion[] }> => {
  try {
    const provider = getActiveProvider();
    if (provider === 'opencode' && !getOpenCodeApiKey().trim()) {
      throw new Error('Bạn đang chọn OpenCode Go nhưng chưa nhập OpenCode Go API Key. Vui lòng mở Cài đặt (⚙️) và nhập API Key.');
    }
    if (provider === 'deepseek' && !getDeepSeekApiKey().trim()) {
      throw new Error('Bạn đang chọn DeepSeek nhưng chưa nhập DeepSeek API Key. Vui lòng mở Cài đặt (⚙️) và nhập API Key.');
    }
    if (provider === 'groq' && !getGroqApiKey().trim()) {
      throw new Error('Bạn đang chọn Groq nhưng chưa nhập Groq API Key. Vui lòng mở Cài đặt (⚙️) và nhập API Key.');
    }
    if (provider === 'openrouter' && !getOpenRouterApiKey().trim()) {
      throw new Error('Bạn đang chọn OpenRouter nhưng chưa nhập OpenRouter API Key. Vui lòng mở Cài đặt (⚙️) và nhập API Key.');
    }

    const res = await fetch('/api/quiz/generate', {
      method: 'POST',
      headers: getRequestHeaders(),
      body: JSON.stringify({
        topic,
        useSearch,
        historyContext,
        existingTopics,
        quizFormat,
        documentContext,
        modelId: getActiveModel(),
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Lỗi từ máy chủ: ${res.statusText}`);
    }

    return await res.json();
  } catch (error: any) {
    console.error("AI Generation Error:", error);
    throw new Error(error.message || "Đã có lỗi xảy ra khi tạo câu hỏi.");
  }
};

export interface BankSourceInput {
  id: number;
  question: string;
  options: string[];
  correctAnswerIndex: number;
}

/**
 * Rewrites question stems + explanations for questions that already have a
 * verified answer in the source document. Answers/options are never generated
 * by the model, so correctness is preserved.
 */
export const paraphraseBankQuestions = async (
  sources: BankSourceInput[]
): Promise<Record<number, { question: string; explanation: string }>> => {
  const provider = getActiveProvider();
  if (provider === 'opencode' && !getOpenCodeApiKey().trim()) {
    throw new Error('Bạn đang chọn OpenCode Go nhưng chưa nhập API Key. Vui lòng mở Cài đặt (⚙️).');
  }
  if (provider === 'deepseek' && !getDeepSeekApiKey().trim()) {
    throw new Error('Bạn đang chọn DeepSeek nhưng chưa nhập API Key. Vui lòng mở Cài đặt (⚙️).');
  }
  if (provider === 'groq' && !getGroqApiKey().trim()) {
    throw new Error('Bạn đang chọn Groq nhưng chưa nhập API Key. Vui lòng mở Cài đặt (⚙️).');
  }
  if (provider === 'openrouter' && !getOpenRouterApiKey().trim()) {
    throw new Error('Bạn đang chọn OpenRouter nhưng chưa nhập API Key. Vui lòng mở Cài đặt (⚙️).');
  }

  const res = await fetch('/api/quiz/from-bank', {
    method: 'POST',
    headers: getRequestHeaders(),
    body: JSON.stringify({
      sources: sources.map(source => ({
        id: source.id,
        question: source.question,
        correctAnswer: source.options[source.correctAnswerIndex] || ''
      })),
      modelId: getActiveModel()
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Lỗi từ máy chủ: ${res.statusText}`);
  }

  const data = await res.json();
  const result: Record<number, { question: string; explanation: string }> = {};
  if (Array.isArray(data?.items)) {
    for (const item of data.items) {
      const id = Number(item?.sourceId);
      if (!Number.isFinite(id)) continue;
      const source = sources.find(s => s.id === id);
      if (!source) continue;
      result[id] = {
        question: typeof item.question === 'string' && item.question.trim()
          ? item.question.trim()
          : source.question,
        explanation: typeof item.explanation === 'string' ? item.explanation.trim() : ''
      };
    }
  }

  return result;
};

export interface VerifiedVariantSource {
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation?: string;
}

export interface VerifiedVariant {
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
}

/**
 * Generates new variants of questions the user answered incorrectly.
 * The server verifies each variant against the original correct answer text,
 * so the returned answer index is always anchored to the source answer.
 */
export const generateVerifiedVariants = async (
  sources: VerifiedVariantSource[],
  difficulty: DifficultyLevel = 'medium'
): Promise<Record<number, VerifiedVariant>> => {
  const provider = getActiveProvider();
  if (provider === 'opencode' && !getOpenCodeApiKey().trim()) {
    throw new Error('Bạn đang chọn OpenCode Go nhưng chưa nhập API Key. Vui lòng mở Cài đặt (⚙️).');
  }
  if (provider === 'deepseek' && !getDeepSeekApiKey().trim()) {
    throw new Error('Bạn đang chọn DeepSeek nhưng chưa nhập API Key. Vui lòng mở Cài đặt (⚙️).');
  }
  if (provider === 'groq' && !getGroqApiKey().trim()) {
    throw new Error('Bạn đang chọn Groq nhưng chưa nhập API Key. Vui lòng mở Cài đặt (⚙️).');
  }
  if (provider === 'openrouter' && !getOpenRouterApiKey().trim()) {
    throw new Error('Bạn đang chọn OpenRouter nhưng chưa nhập API Key. Vui lòng mở Cài đặt (⚙️).');
  }

  const res = await fetch('/api/quiz/variants', {
    method: 'POST',
    headers: getRequestHeaders(),
    body: JSON.stringify({
      sources: sources.map(source => ({
        question: source.question,
        options: source.options,
        correctAnswerIndex: source.correctAnswerIndex,
        explanation: source.explanation || ''
      })),
      difficulty,
      modelId: getActiveModel()
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Lỗi từ máy chủ: ${res.statusText}`);
  }

  const data = await res.json();
  const result: Record<number, VerifiedVariant> = {};
  if (Array.isArray(data?.items)) {
    for (const item of data.items) {
      const sourceId = Number(item?.sourceId);
      if (!Number.isInteger(sourceId) || sourceId < 0 || sourceId >= sources.length) continue;
      if (!Array.isArray(item.options) || item.options.length < 2) continue;

      const options = item.options.map((option: any) => (typeof option === 'string' ? option : option == null ? '' : String(option)));
      const correctAnswerIndex = Number(item.correctAnswerIndex);
      if (!Number.isInteger(correctAnswerIndex) || correctAnswerIndex < 0 || correctAnswerIndex >= options.length) continue;

      result[sourceId] = {
        question: typeof item.question === 'string' && item.question.trim()
          ? item.question.trim()
          : sources[sourceId].question,
        options,
        correctAnswerIndex,
        explanation: typeof item.explanation === 'string' ? item.explanation.trim() : ''
      };
    }
  }

  return result;
};

export const evaluateQuizPerformance = async (
  topic: string,
  questions: QuizQuestion[],
  userAnswers: Record<number, number | string>
): Promise<QuizEvaluation> => {
  try {
    const res = await fetch('/api/quiz/evaluate', {
      method: 'POST',
      headers: getRequestHeaders(),
      body: JSON.stringify({
        topic,
        questions,
        userAnswers,
        modelId: getActiveModel(),
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Lỗi từ máy chủ: ${res.statusText}`);
    }

    return await res.json();
  } catch (error: any) {
    console.error("Evaluation Error:", error);
    throw new Error(error.message || "Lỗi khi đánh giá bài làm.");
  }
};

export const generateMoreQuestions = async (
  topic: string,
  currentQuestions: QuizQuestion[],
  count: number,
  difficulty: DifficultyLevel,
  type: ExtensionType,
  weaknesses?: string[],
  useSearch: boolean = false,
  quizFormat: 'multiple_choice' | 'short_answer' | 'mixed' | 'true_false' = 'multiple_choice',
  documentContext: string = ''
): Promise<QuizQuestion[]> => {
  try {
    const res = await fetch('/api/quiz/generate-more', {
      method: 'POST',
      headers: getRequestHeaders(),
      body: JSON.stringify({
        topic,
        currentQuestions,
        count,
        difficulty,
        type,
        weaknesses,
        useSearch,
        quizFormat,
        documentContext,
        modelId: getActiveModel(),
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Lỗi từ máy chủ: ${res.statusText}`);
    }

    return await res.json();
  } catch (error: any) {
    console.error("Generate More Error:", error);
    throw new Error(error.message || "Lỗi khi tạo thêm câu hỏi.");
  }
};

export const generateStudyMaterial = async (topic: string, documentContext: string = ''): Promise<StudyMaterial> => {
  try {
    const res = await fetch('/api/study/generate', {
      method: 'POST',
      headers: getRequestHeaders(),
      body: JSON.stringify({
        topic,
        documentContext,
        modelId: getActiveModel(),
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Lỗi từ máy chủ: ${res.statusText}`);
    }

    return await res.json();
  } catch (error: any) {
    console.error("Generate Study Material Error:", error);
    throw new Error(error.message || "Lỗi khi tạo tài liệu học tập.");
  }
};

export const generateAlgorithmQuiz = async (topic: string): Promise<AlgorithmQuiz> => {
  try {
    const res = await fetch('/api/algorithm/generate', {
      method: 'POST',
      headers: getRequestHeaders(),
      body: JSON.stringify({
        topic,
        modelId: getActiveModel(),
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Lỗi từ máy chủ: ${res.statusText}`);
    }

    return await res.json();
  } catch (error: any) {
    console.error("Generate Algorithm Quiz Error:", error);
    throw new Error(error.message || "Lỗi khi tạo bài tập thuật toán.");
  }
};

export const analyzeAndMergeTopics = async (topics: string[]): Promise<Record<string, string>> => {
  try {
    const res = await fetch('/api/topics/analyze-and-merge', {
      method: 'POST',
      headers: getRequestHeaders(),
      body: JSON.stringify({
        topics,
        modelId: getActiveModel(),
      }),
    });

    if (!res.ok) return {};
    return await res.json();
  } catch (error: any) {
    console.error("Analyze and Merge Topics Error:", error);
    return {};
  }
};

export const chatWithAI = async (
  messages: { role: 'user' | 'assistant'; content: string }[],
  concept: string
): Promise<string> => {
  try {
    const res = await fetch('/api/feynman/chat', {
      method: 'POST',
      headers: getRequestHeaders(),
      body: JSON.stringify({
        messages,
        concept,
        modelId: getActiveModel(),
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Lỗi từ máy chủ: ${res.statusText}`);
    }

    const data = await res.json();
    return data.text || "Xin lỗi, tôi không thể phản hồi lúc này.";
  } catch (error: any) {
    console.error("Chat Error:", error);
    throw new Error(error.message || "Lỗi khi trò chuyện với AI.");
  }
};