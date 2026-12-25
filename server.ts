import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from .env.local / .env before reading them.
// (Vite only loads env after this module is evaluated, which is too late for the API key.)
for (const envFile of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(path.resolve(__dirname, envFile));
  } catch {
    // File not found or unsupported Node version - ignore.
  }
}

const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || '';
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const DEFAULT_DEEPSEEK_MODEL = 'deepseek-flash';
const DEFAULT_OPENCODE_MODEL = 'deepseek-v4.1-flash';
const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';
const DEFAULT_OPENROUTER_MODEL = 'google/gemini-3.8-flash';

// Helpers for Provider & Key extraction
function getRequestProvider(req: Request): string {
  const header = req.headers['x-ai-provider'];
  if (typeof header === 'string' && header.trim()) {
    return header.trim().toLowerCase();
  }
  return req.body?.provider || 'gemini';
}

function getRequestDeepSeekKey(req: Request): string {
  const header = req.headers['x-deepseek-api-key'];
  if (typeof header === 'string' && header.trim()) {
    return header.trim();
  }
  return req.body?.deepSeekApiKey || process.env.DEEPSEEK_API_KEY || '';
}

function getRequestOpenCodeKey(req: Request): string {
  const header = req.headers['x-opencode-api-key'];
  if (typeof header === 'string' && header.trim()) {
    return header.trim();
  }
  return req.body?.openCodeApiKey || process.env.OPENCODE_API_KEY || '';
}

function getRequestGroqKey(req: Request): string {
  const header = req.headers['x-groq-api-key'];
  if (typeof header === 'string' && header.trim()) {
    return header.trim();
  }
  return req.body?.groqApiKey || process.env.GROQ_API_KEY || '';
}

function getRequestOpenRouterKey(req: Request): string {
  const header = req.headers['x-openrouter-api-key'];
  if (typeof header === 'string' && header.trim()) {
    return header.trim();
  }
  return req.body?.openRouterApiKey || process.env.OPENROUTER_API_KEY || '';
}

function getRequestGeminiKey(req: Request): string {
  const header = req.headers['x-gemini-api-key'];
  if (typeof header === 'string' && header.trim()) {
    return header.trim();
  }
  return req.body?.geminiApiKey || process.env.GEMINI_API_KEY || process.env.API_KEY || '';
}

// Per-key Gemini clients: a key entered in Settings overrides the server env key.
const geminiKeyClients = new Map<string, GoogleGenAI>();
function getGeminiClient(req: Request): GoogleGenAI {
  const key = getRequestGeminiKey(req);
  if (!key || key === apiKey) return ai;
  let client = geminiKeyClients.get(key);
  if (!client) {
    client = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    geminiKeyClients.set(key, client);
  }
  return client;
}

function getRequestOpenCodeSession(req: Request): string {
  const header = req.headers['x-opencode-session'];
  if (typeof header === 'string' && header.trim()) {
    const val = header.trim();
    return val.startsWith('ses_') ? val : `ses_${val}`;
  }
  return `ses_${Math.random().toString(36).substring(2, 10)}${Date.now().toString(36)}`;
}

function cleanJsonResponse(raw: string): string {
  let text = raw.trim();
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
  }
  return text;
}

// Sanitize AI-generated questions so missing/invalid fields never crash the UI
// or break Firestore writes (Firestore rejects `undefined` values).
function normalizeQuestions(input: unknown): any[] {
  if (!Array.isArray(input)) return [];

  return input.map((raw, index) => {
    const q: any = raw && typeof raw === 'object' ? { ...(raw as any) } : {};
    const allowedTypes = ['multiple_choice', 'short_answer', 'true_false'];

    // Always emit the fields required by Firestore security rules for each type.
    if (Array.isArray(q.options)) {
      q.options = q.options.map((option: any) => (typeof option === 'string' ? option : option == null ? '' : String(option)));
    }

    if (!allowedTypes.includes(q.type)) {
      q.type = Array.isArray(q.options) && q.options.length > 0 ? 'multiple_choice' : 'short_answer';
    }

    // A multiple-choice question without usable options cannot satisfy the rules/schema.
    if (q.type === 'multiple_choice' && (!Array.isArray(q.options) || q.options.length === 0)) {
      q.type = 'short_answer';
    }

    q.question = typeof q.question === 'string' && q.question.trim() ? q.question : `Câu hỏi ${index + 1}`;
    q.explanation = typeof q.explanation === 'string' ? q.explanation : '';

    if (q.type === 'multiple_choice') {
      if (typeof q.correctAnswerIndex !== 'number' || q.correctAnswerIndex < 0 || q.correctAnswerIndex >= q.options.length) {
        q.correctAnswerIndex = 0;
      }
    } else if (q.type === 'short_answer') {
      q.correctTextAnswer = typeof q.correctTextAnswer === 'string'
        ? q.correctTextAnswer
        : (q.correctTextAnswer == null ? '' : String(q.correctTextAnswer));
    } else if (q.type === 'true_false') {
      q.trueFalseQueries = Array.isArray(q.trueFalseQueries) && q.trueFalseQueries.length > 0
        ? q.trueFalseQueries.map((tf: any) => ({
            content: typeof tf?.content === 'string' ? tf.content : '',
            isTrue: tf?.isTrue === true,
            explanation: typeof tf?.explanation === 'string' ? tf.explanation : '',
          }))
        : [{ content: '', isTrue: false, explanation: '' }];
    }

    return q;
  });
}

// OpenCode Go API Calling Helper (OpenAI-compatible inference)
async function callOpenCodeChat({
  apiKey,
  model,
  messages,
  sessionId,
  jsonMode = false,
  temperature = 0.7,
}: {
  apiKey: string;
  model: string;
  messages: Array<{ role: string; content: string }>;
  sessionId?: string;
  jsonMode?: boolean;
  temperature?: number;
}): Promise<string> {
  const key = apiKey.trim();
  if (!key) {
    throw new Error('Chưa cung cấp OpenCode Go API Key. Vui lòng nhập API Key trong phần Cài đặt.');
  }

  // OpenCode Go strictly requires 'x-opencode-session' in format ses_<id> for consistent routing & prompt caching
  const session = (sessionId && sessionId.trim())
    ? (sessionId.trim().startsWith('ses_') ? sessionId.trim() : `ses_${sessionId.trim()}`)
    : `ses_${Math.random().toString(36).substring(2, 10)}${Date.now().toString(36)}`;

  const modelId = model || DEFAULT_OPENCODE_MODEL;
  const bodyPayload: any = {
    model: modelId,
    messages,
    temperature,
  };

  if (jsonMode) {
    bodyPayload.response_format = { type: 'json_object' };
  }

  // Endpoints to try: Zen Go primary, then inference fallbacks
  const endpoints = [
    'https://opencode.ai/zen/go/v1/chat/completions',
    'https://opencode.ai/inference/v1/chat/completions',
    'https://opencode.ai/inference/go/openai/v1/chat/completions',
  ];

  let lastError: Error | null = null;
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`,
          'x-opencode-session': session,
        },
        body: JSON.stringify(bodyPayload),
      });

      if (!response.ok) {
        // If 404, endpoint might be alternate route, try next
        if (response.status === 404 && endpoint !== endpoints[endpoints.length - 1]) {
          continue;
        }
        const errorText = await response.text().catch(() => '');
        let parsedMsg = errorText;
        try {
          const errObj = JSON.parse(errorText);
          parsedMsg = errObj.error?.message || errObj.message || errorText;
        } catch (_) {}
        throw new Error(`OpenCode Go API error (${response.status}): ${parsedMsg}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';
      return content;
    } catch (err: any) {
      lastError = err;
      if (err.message?.includes('OpenCode Go API error (401)') || err.message?.includes('OpenCode Go API error (403)')) {
        // Auth error, don't keep trying
        throw err;
      }
    }
  }

  throw lastError || new Error('Không thể kết nối đến OpenCode Go API.');
}

// DeepSeek API Calling Helper
async function callDeepSeekChat({
  apiKey,
  model,
  messages,
  jsonMode = false,
  temperature = 0.7,
}: {
  apiKey: string;
  model: string;
  messages: Array<{ role: string; content: string }>;
  jsonMode?: boolean;
  temperature?: number;
}): Promise<string> {
  const key = apiKey.trim();
  if (!key) {
    throw new Error('Chưa cung cấp DeepSeek API Key. Vui lòng nhập API Key trong phần Cài đặt.');
  }

  const modelId = model || DEFAULT_DEEPSEEK_MODEL;
  const isReasoner = modelId.toLowerCase().includes('reasoner');

  const bodyPayload: any = {
    model: modelId,
    messages,
  };

  if (!isReasoner) {
    if (jsonMode) {
      bodyPayload.response_format = { type: 'json_object' };
    }
    bodyPayload.temperature = temperature;
  }

  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`,
    },
    body: JSON.stringify(bodyPayload),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    let parsedMsg = errorText;
    try {
      const errObj = JSON.parse(errorText);
      parsedMsg = errObj.error?.message || errObj.message || errorText;
    } catch (_) {}
    throw new Error(`DeepSeek API error (${response.status}): ${parsedMsg}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || '';
  return content;
}

// Groq API Calling Helper (OpenAI-compatible)
async function callGroqChat({
  apiKey,
  model,
  messages,
  jsonMode = false,
  temperature = 0.7,
}: {
  apiKey: string;
  model: string;
  messages: Array<{ role: string; content: string }>;
  jsonMode?: boolean;
  temperature?: number;
}): Promise<string> {
  const key = apiKey.trim();
  if (!key) {
    throw new Error('Chưa cung cấp Groq API Key. Vui lòng nhập API Key trong phần Cài đặt.');
  }

  const modelId = model || DEFAULT_GROQ_MODEL;
  const lowerModel = modelId.toLowerCase();
  // Reasoning models on Groq (QwQ, DeepSeek R1 distill, GPT OSS) reject some
  // sampling parameters; keep JSON mode but drop temperature for them.
  const isReasoning = lowerModel.includes('qwq') || lowerModel.includes('deepseek-r1') || lowerModel.includes('gpt-oss');

  const bodyPayload: any = {
    model: modelId,
    messages,
  };

  if (jsonMode) {
    bodyPayload.response_format = { type: 'json_object' };
  }
  if (!isReasoning) {
    bodyPayload.temperature = temperature;
  }

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`,
    },
    body: JSON.stringify(bodyPayload),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    let parsedMsg = errorText;
    try {
      const errObj = JSON.parse(errorText);
      parsedMsg = errObj.error?.message || errObj.message || errorText;
    } catch (_) {}
    throw new Error(`Groq API error (${response.status}): ${parsedMsg}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || '';
  return content;
}

// OpenRouter API Calling Helper (OpenAI-compatible)
async function callOpenRouterChat({
  apiKey,
  model,
  messages,
  jsonMode = false,
  temperature = 0.7,
}: {
  apiKey: string;
  model: string;
  messages: Array<{ role: string; content: string }>;
  jsonMode?: boolean;
  temperature?: number;
}): Promise<string> {
  const key = apiKey.trim();
  if (!key) {
    throw new Error('Chưa cung cấp OpenRouter API Key. Vui lòng nhập API Key trong phần Cài đặt.');
  }

  const modelId = model || DEFAULT_OPENROUTER_MODEL;

  const callOnce = async (withJsonMode: boolean) => {
    const bodyPayload: any = {
      model: modelId,
      messages,
      temperature,
    };
    if (withJsonMode) {
      bodyPayload.response_format = { type: 'json_object' };
    }
    return fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`,
        'HTTP-Referer': 'http://localhost:3000',
        'X-Title': 'AI Quiz Generator',
      },
      body: JSON.stringify(bodyPayload),
    });
  };

  const readErrorMessage = (errorText: string): string => {
    try {
      const errObj = JSON.parse(errorText);
      return errObj.error?.message || errObj.message || errorText;
    } catch (_) {
      return errorText;
    }
  };

  let response = await callOnce(jsonMode);

  if (!response.ok && jsonMode) {
    const errorText = await response.text().catch(() => '');
    // Not every OpenRouter model supports response_format; retry in plain mode
    // so JSON-mode requests still work with those models.
    if (/response_format|structured|json_object|not support/i.test(errorText)) {
      response = await callOnce(false);
    } else {
      throw new Error(`OpenRouter API error (${response.status}): ${readErrorMessage(errorText)}`);
    }
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`OpenRouter API error (${response.status}): ${readErrorMessage(errorText)}`);
  }

  const data = await response.json();
  if (data?.error) {
    throw new Error(`OpenRouter API error: ${data.error?.message || 'không rõ nguyên nhân'}`);
  }
  const content = data.choices?.[0]?.message?.content || '';
  return content;
}

// Dispatcher shared by quiz routes for the OpenAI-compatible providers.
async function callGroqOrOpenRouterChat({
  provider,
  req,
  modelId,
  messages,
  jsonMode = true,
}: {
  provider: string;
  req: Request;
  modelId?: string;
  messages: Array<{ role: string; content: string }>;
  jsonMode?: boolean;
}): Promise<string> {
  if (provider === 'openrouter') {
    return callOpenRouterChat({
      apiKey: getRequestOpenRouterKey(req),
      model: modelId || DEFAULT_OPENROUTER_MODEL,
      messages,
      jsonMode,
    });
  }
  return callGroqChat({
    apiKey: getRequestGroqKey(req),
    model: modelId || DEFAULT_GROQ_MODEL,
    messages,
    jsonMode,
  });
}

// Calls the active provider in JSON mode and returns the parsed object.
async function callAIJson({
  provider,
  req,
  modelId,
  system,
  prompt,
  temperature = 0.2,
}: {
  provider: string;
  req: Request;
  modelId?: string;
  system: string;
  prompt: string;
  temperature?: number;
}): Promise<any> {
  if (provider === 'opencode') {
    const text = await callOpenCodeChat({
      apiKey: getRequestOpenCodeKey(req),
      model: modelId || DEFAULT_OPENCODE_MODEL,
      sessionId: getRequestOpenCodeSession(req),
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      jsonMode: true,
      temperature,
    });
    return JSON.parse(cleanJsonResponse(text));
  }

  if (provider === 'deepseek') {
    const text = await callDeepSeekChat({
      apiKey: getRequestDeepSeekKey(req),
      model: modelId || DEFAULT_DEEPSEEK_MODEL,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      jsonMode: true,
      temperature,
    });
    return JSON.parse(cleanJsonResponse(text));
  }

  if (provider === 'groq') {
    const text = await callGroqChat({
      apiKey: getRequestGroqKey(req),
      model: modelId || DEFAULT_GROQ_MODEL,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      jsonMode: true,
      temperature,
    });
    return JSON.parse(cleanJsonResponse(text));
  }

  if (provider === 'openrouter') {
    const text = await callOpenRouterChat({
      apiKey: getRequestOpenRouterKey(req),
      model: modelId || DEFAULT_OPENROUTER_MODEL,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      jsonMode: true,
      temperature,
    });
    return JSON.parse(cleanJsonResponse(text));
  }

  const response = await getGeminiClient(req).models.generateContent({
    model: modelId || DEFAULT_GEMINI_MODEL,
    contents: `${system}\n\n${prompt}`,
    config: {
      responseMimeType: 'application/json',
    },
  });
  return JSON.parse(cleanJsonResponse(response.text || '{}'));
}

const QUIZ_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      type: {
        type: Type.STRING,
        enum: ["multiple_choice", "short_answer", "true_false"],
        description: "Loại câu hỏi: trắc nghiệm (multiple_choice), trả lời ngắn (short_answer), hoặc đúng/sai (true_false)"
      },
      question: {
        type: Type.STRING,
        description: "Nội dung câu hỏi"
      },
      options: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "Danh sách 4 đáp án. CHỈ DÙNG khi type là multiple_choice."
      },
      correctAnswerIndex: {
        type: Type.INTEGER,
        description: "Chỉ số đáp án đúng. CHỈ DÙNG khi type là multiple_choice."
      },
      correctTextAnswer: {
        type: Type.STRING,
        description: "Đáp án đúng chính xác, ngắn gọn (ví dụ: '15', 'x = 2'). CHỈ DÙNG khi type là short_answer."
      },
      trueFalseQueries: {
        type: Type.ARRAY,
        description: "Danh sách các mệnh đề đúng/sai. CHỈ DÙNG khi type là true_false. Thường có 4 mệnh đề.",
        items: {
          type: Type.OBJECT,
          properties: {
            content: { type: Type.STRING, description: "Nội dung mệnh đề" },
            isTrue: { type: Type.BOOLEAN, description: "Mệnh đề này đúng hay sai (true/false)" },
            explanation: { type: Type.STRING, description: "Giải thích tại sao mệnh đề này đúng hoặc sai" }
          },
          required: ["content", "isTrue", "explanation"]
        }
      },
      explanation: {
        type: Type.STRING,
        description: "Giải thích ngắn gọn tại sao đáp án đó đúng"
      },
      hasMathGraph: {
        type: Type.BOOLEAN,
        description: "Chỉ đặt true nếu câu hỏi có yêu cầu vẽ đồ thị hàm số đồ hoặc bảng biến thiên"
      },
      mathGraphConfig: {
        type: Type.OBJECT,
        description: "Chỉ khai báo nếu hasMathGraph là true. Định cấu hình cho đồ thị hàm số (bằng LaTeX) hoặc bảng biến thiên.",
        properties: {
          type: {
            type: Type.STRING,
            enum: ["function_plot", "variation_table"],
            description: "Dạng đồ thị (đồ thị hàm số) hoặc bảng biến thiên (variation_table)"
          },
          expression: {
            type: Type.STRING,
            description: "Biểu thức hàm số bằng LaTeX (Ví dụ: y = x^2 - 4x + 3 hoặc f(x) = \\frac{2x+1}{x-1}). BẮT BUỘC dùng cho function_plot."
          },
          domain: {
            type: Type.ARRAY,
            items: { type: Type.NUMBER },
            description: "Mảng gồm 2 phần tử start, end (Ví dụ [-5, 5]) cho miền giá trị x. Để trống tự lấy mặc định."
          },
          tableData: {
            type: Type.OBJECT,
            description: "Dữ liệu bảng biến thiên (BẮT BUỘC KHAI BÁO CHO variation_table).",
            properties: {
              x: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Các mốc giá trị của x ví dụ: ['-\\\\infty', '0', '2', '+\\\\infty']" },
              yPrime: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Dấu của y' tương ứng các khoảng, ví dụ: ['+', '0', '-', '0', '+']" },
              y: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Giá trị của y, ví dụ: ['-\\\\infty', '4', '0', '+\\\\infty']" }
            },
            required: ["x", "yPrime", "y"]
          }
        },
        required: ["type"]
      }
    },
    required: ["type", "question", "explanation"],
    propertyOrdering: ["type", "question", "options", "correctAnswerIndex", "correctTextAnswer", "trueFalseQueries", "explanation", "hasMathGraph", "mathGraphConfig"]
  }
};

const STUDY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "Tiêu đề tài liệu" },
    introduction: { type: Type.STRING, description: "Đoạn giới thiệu tổng quan, sử dụng **đậm** cho từ khóa quan trọng" },
    sections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          heading: { type: Type.STRING, description: "Tiêu đề mục nhỏ" },
          content: { type: Type.STRING, description: "Nội dung chi tiết. BẮT BUỘC sử dụng **text** để đánh dấu các ý, từ khóa, định nghĩa quan trọng." }
        },
        required: ["heading", "content"]
      }
    },
    conclusion: { type: Type.STRING, description: "Kết luận và tóm tắt, sử dụng **đậm** cho ý chính" }
  },
  required: ["title", "introduction", "sections", "conclusion"]
};

const ALGO_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    algorithm_name: { type: Type.STRING, description: "Tên thuật toán" },
    language: { type: Type.STRING, description: "Ngôn ngữ lập trình (python)" },
    code_snippet: { type: Type.STRING, description: "Đoạn code Python hoàn chỉnh, có thụt lề chuẩn PEP8. Sử dụng \\n để xuống dòng." },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: "Định danh mệnh đề (a, b, c, d)" },
          content: { type: Type.STRING, description: "Nội dung mệnh đề cần kiểm tra Đúng/Sai" },
          correct_answer: { type: Type.STRING, enum: ["Đ", "S"], description: "Đáp án đúng (Đ hoặc S)" },
          explanation: { type: Type.STRING, description: "Giải thích ngắn gọn (1 câu) tại sao mệnh đề này Đúng hoặc Sai." }
        },
        required: ["id", "content", "correct_answer", "explanation"]
      }
    }
  },
  required: ["algorithm_name", "language", "code_snippet", "questions"]
};

async function startServer() {
  const app = express();
  const port = process.env.PORT || 3000;

  app.use(express.json({ limit: '10mb' }));

  // GET /api/health — lightweight liveness check for uptime monitors (e.g. UptimeRobot).
  // Does not call any AI provider, read API keys, or touch disk, so it is safe to ping often.
  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      ok: true,
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // GET /api/models (Gemini models list)
  app.get('/api/models', async (req: Request, res: Response) => {
    try {
      const pager = await getGeminiClient(req).models.list();
      const modelsList: any[] = [];

      for await (const m of pager) {
        const id = m.name?.replace(/^models\//, '') || '';
        const actions = m.supportedActions || [];

        if (!actions.includes('generateContent') && !actions.includes('countTokens')) {
          continue;
        }

        const lower = id.toLowerCase();
        if (
          lower.startsWith('veo-') ||
          lower.startsWith('lyria-') ||
          lower.includes('-tts') ||
          lower.includes('transcribe') ||
          lower.includes('robotics') ||
          lower.includes('computer-use')
        ) {
          continue;
        }

        let category = 'other';
        if (
          id === 'gemini-3.8-flash' ||
          id === 'gemini-3.1-pro-preview' ||
          id === 'gemini-3.1-flash-lite' ||
          id === 'gemini-flash-latest' ||
          id === 'gemini-pro-latest'
        ) {
          category = 'recommended';
        } else if (lower.includes('flash')) {
          category = 'flash';
        } else if (lower.includes('pro')) {
          category = 'pro';
        } else if (lower.includes('gemma')) {
          category = 'gemma';
        }

        modelsList.push({
          id,
          name: m.name || `models/${id}`,
          displayName: m.displayName || id,
          description: m.description || '',
          inputTokenLimit: m.inputTokenLimit,
          outputTokenLimit: m.outputTokenLimit,
          thinking: !!m.thinking,
          category,
        });
      }

      const categoryOrder: Record<string, number> = {
        recommended: 1,
        flash: 2,
        pro: 3,
        gemma: 4,
        other: 5,
      };

      modelsList.sort((a, b) => {
        const orderA = categoryOrder[a.category] || 99;
        const orderB = categoryOrder[b.category] || 99;
        if (orderA !== orderB) return orderA - orderB;
        return a.displayName.localeCompare(b.displayName);
      });

      res.json(modelsList);
    } catch (err: any) {
      console.warn('Backend fetch models error:', err);
      res.status(500).json({ error: err?.message || 'Lỗi khi lấy danh sách model' });
    }
  });

  // GET /api/opencode/models (List available models from OpenCode Go or presets)
  app.get('/api/opencode/models', async (req: Request, res: Response) => {
    const openCodeKey = getRequestOpenCodeKey(req);
    const endpoints = [
      'https://opencode.ai/zen/go/v1/models',
      'https://opencode.ai/inference/v1/models',
    ];

    if (openCodeKey) {
      const session = getRequestOpenCodeSession(req);
      for (const endpoint of endpoints) {
        try {
          const resp = await fetch(endpoint, {
            headers: {
              'Authorization': `Bearer ${openCodeKey}`,
              'x-opencode-session': session,
            },
          });
          if (resp.ok) {
            const data = await resp.json();
            if (Array.isArray(data.data) && data.data.length > 0) {
              return res.json(data.data);
            }
          }
        } catch (_) {}
      }
    }

    // Default presets fallback
    res.json([
      { id: 'deepseek-v4.1-flash', displayName: 'DeepSeek V4.1 Flash', description: 'Mô hình Flash thế hệ mới của DeepSeek qua OpenCode Go', badge: 'Khuyên dùng' },
      { id: 'kimi-k3', displayName: 'Kimi K3', description: 'Mô hình Kimi với ngữ cảnh rộng và tư duy xuất sắc', badge: 'Phổ biến' },
      { id: 'glm-5.3-flash', displayName: 'GLM 5.3 Flash', description: 'Mô hình GLM tối ưu tốc độ và phản hồi tức thì', badge: 'Tốc độ cao' },
      { id: 'minimax-m3', displayName: 'MiniMax M3', description: 'Mô hình lý luận mạnh mẽ từ MiniMax', badge: 'Chuyên sâu' },
      { id: 'grok-4.7', displayName: 'Grok 4.7', description: 'Mô hình Grok thế hệ mới tư duy linh hoạt', badge: 'Mới nhất' },
    ]);
  });

  // GET /api/groq/models (List available models from Groq or presets)
  app.get('/api/groq/models', async (req: Request, res: Response) => {
    const groqKey = getRequestGroqKey(req);

    if (groqKey) {
      try {
        const resp = await fetch('https://api.groq.com/openai/v1/models', {
          headers: {
            'Authorization': `Bearer ${groqKey}`,
          },
        });
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data.data) && data.data.length > 0) {
            const prettyName = (id: string): string =>
              id
                .split('/')
                .pop()!
                .split(/[-_]+/)
                .filter(Boolean)
                .map(part => (/^\d/.test(part) ? part : part.charAt(0).toUpperCase() + part.slice(1)))
                .join(' ');
            return res.json(
              data.data.map((model: any) => ({
                id: model.id,
                displayName: prettyName(model.id),
                description: `Mô hình ${model.id} từ Groq`,
                badge: model.id === DEFAULT_GROQ_MODEL ? 'Khuyên dùng' : 'Groq',
              }))
            );
          }
        }
      } catch (_) {}
    }

    // Default presets fallback
    res.json([
      { id: 'llama-3.3-70b-versatile', displayName: 'Llama 3.3 70B Versatile', description: 'Model Groq phổ biến và cân bằng nhất cho việc sinh câu hỏi', badge: 'Khuyên dùng' },
      { id: 'llama-3.1-8b-instant', displayName: 'Llama 3.1 8B Instant', description: 'Nhẹ và cực nhanh cho các tác vụ ngắn', badge: 'Siêu nhanh' },
      { id: 'openai/gpt-oss-120b', displayName: 'GPT OSS 120B', description: 'Model mã nguồn mở lớn của OpenAI qua Groq', badge: 'Mạnh' },
      { id: 'openai/gpt-oss-20b', displayName: 'GPT OSS 20B', description: 'Bản nhỏ nhẹ của GPT OSS', badge: 'Nhẹ' },
      { id: 'qwen-qwq-32b', displayName: 'Qwen QwQ 32B', description: 'Model suy luận chuyên sâu qua Groq', badge: 'Suy luận' },
      { id: 'deepseek-r1-distill-llama-70b', displayName: 'DeepSeek R1 Distill Llama 70B', description: 'Bản distill của DeepSeek R1 qua Groq', badge: 'Suy luận cao cấp' },
    ]);
  });

  // GET /api/openrouter/models (List available models from OpenRouter or presets)
  app.get('/api/openrouter/models', async (req: Request, res: Response) => {
    const preferredIds = [
      DEFAULT_OPENROUTER_MODEL,
      'deepseek/deepseek-v4.1-flash',
      'openai/gpt-6.2-astra',
      'anthropic/claude-sonnet-5.5',
      'qwen/qwen3.8-flash',
      'moonshotai/kimi-k3',
      'z-ai/glm-5.3:free',
      'x-ai/grok-4.7',
    ];

    const fallbackPresets = [
      { id: 'google/gemini-3.8-flash', displayName: 'Gemini 3.8 Flash (qua OpenRouter)', description: 'Cân bằng tốt nhất giữa tốc độ và chất lượng, giá rẻ, sinh câu hỏi tiếng Việt tốt.', badge: 'Khuyên dùng' },
      { id: 'deepseek/deepseek-v4.1-flash', displayName: 'DeepSeek V4.1 Flash', description: 'Rất rẻ và nhanh, lập luận tốt cho câu hỏi trắc nghiệm.', badge: 'Tiết kiệm' },
      { id: 'openai/gpt-6.2-astra', displayName: 'GPT-6.2 Astra', description: 'Model mạnh nhất của OpenAI trên OpenRouter, phù hợp đề khó và giải thích dài.', badge: 'Mạnh' },
      { id: 'anthropic/claude-sonnet-5.5', displayName: 'Claude Sonnet 5.5', description: 'Suy luận và viết tiếng Việt mạch lạc, giải thích đáp án chi tiết.', badge: 'Chất lượng cao' },
      { id: 'qwen/qwen3.8-flash', displayName: 'Qwen3.8 Flash', description: 'Đa ngôn ngữ tốt, phản hồi nhanh, chi phí thấp.', badge: 'Đa ngôn ngữ' },
      { id: 'moonshotai/kimi-k3', displayName: 'Kimi K3', description: 'Ngữ cảnh rất dài, hợp xử lý tài liệu lớn.', badge: 'Ngữ cảnh dài' },
      { id: 'z-ai/glm-5.3:free', displayName: 'GLM 5.3 (Miễn phí)', description: 'Bản miễn phí của GLM 5.3 — dùng thử không tốn phí.', badge: 'Miễn phí' },
      { id: 'x-ai/grok-4.7', displayName: 'Grok 4.7', description: 'Model mới của xAI, tư duy linh hoạt.', badge: 'Mới nhất' },
    ];

    try {
      const headers: Record<string, string> = {};
      const openRouterKey = getRequestOpenRouterKey(req);
      if (openRouterKey) {
        headers['Authorization'] = `Bearer ${openRouterKey}`;
      }
      const resp = await fetch('https://openrouter.ai/api/v1/models', { headers });
      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data?.data) && data.data.length > 0) {
          const rows = data.data
            .filter((model: any) => {
              if (!model?.id || typeof model.id !== 'string') return false;
              const id = model.id as string;
              // Skip alias ids and duplicate billing variants that only clutter the list.
              if (id.startsWith('~')) return false;
              if (/:batch$|:tee$/.test(id)) return false;
              const outModalities = model.architecture?.output_modalities;
              if (Array.isArray(outModalities) && !outModalities.includes('text')) return false;
              return true;
            })
            .map((model: any) => {
              const isFree =
                Number(model.pricing?.prompt) === 0 && Number(model.pricing?.completion) === 0;
              return {
                id: model.id as string,
                displayName: (model.name as string) || (model.id as string),
                description:
                  typeof model.description === 'string' && model.description.trim()
                    ? model.description.trim().slice(0, 180)
                    : `Mô hình ${model.id} từ OpenRouter`,
                badge: isFree ? 'Miễn phí' : 'OpenRouter',
              };
            });

          // Show the recommended presets first, then interleave the remaining models
          // by vendor so a capped list still covers every provider.
          const remaining = new Map<string, any>(rows.map((row: any) => [row.id, row]));
          const ordered: any[] = [];
          for (const id of preferredIds) {
            const row = remaining.get(id);
            if (row) {
              ordered.push(row);
              remaining.delete(id);
            }
          }

          const byVendor = new Map<string, any[]>();
          for (const row of remaining.values()) {
            const vendor = (row.id as string).split('/')[0];
            if (!byVendor.has(vendor)) byVendor.set(vendor, []);
            byVendor.get(vendor)!.push(row);
          }
          const groups = Array.from(byVendor.values()).map((group) =>
            group.sort((a: any, b: any) => a.displayName.localeCompare(b.displayName))
          );
          const longest = groups.reduce((max, group) => Math.max(max, group.length), 0);
          for (let i = 0; i < longest; i++) {
            for (const group of groups) {
              if (i < group.length) ordered.push(group[i]);
            }
          }

          const limited = ordered.slice(0, 120).map((row: any) => ({
            ...row,
            badge: row.id === DEFAULT_OPENROUTER_MODEL ? 'Khuyên dùng' : row.badge,
          }));

          if (limited.length > 0) {
            return res.json(limited);
          }
        }
      }
    } catch (_) {}

    res.json(fallbackPresets);
  });

  // POST /api/models/test (Test connection for Gemini, DeepSeek, Groq, or OpenCode Go)
  app.post('/api/models/test', async (req: Request, res: Response) => {
    const provider = getRequestProvider(req);
    const { modelId } = req.body;
    const startTime = Date.now();

    if (provider === 'opencode') {
      const openCodeKey = getRequestOpenCodeKey(req);
      if (!openCodeKey) {
        return res.json({ success: false, latencyMs: 0, error: 'Vui lòng nhập OpenCode Go API Key.' });
      }
      try {
        const text = await callOpenCodeChat({
          apiKey: openCodeKey,
          model: modelId || DEFAULT_OPENCODE_MODEL,
          sessionId: getRequestOpenCodeSession(req),
          messages: [{ role: 'user', content: 'Hi! Please respond with "OK".' }],
          jsonMode: false,
        });
        const latencyMs = Date.now() - startTime;
        if (text) {
          return res.json({ success: true, latencyMs });
        }
        return res.json({ success: false, latencyMs, error: 'Không nhận được phản hồi từ OpenCode Go.' });
      } catch (err: any) {
        const latencyMs = Date.now() - startTime;
        return res.json({ success: false, latencyMs, error: err?.message || 'Lỗi kết nối tới OpenCode Go.' });
      }
    }

    if (provider === 'deepseek') {
      const deepSeekKey = getRequestDeepSeekKey(req);
      if (!deepSeekKey) {
        return res.json({ success: false, latencyMs: 0, error: 'Vui lòng nhập DeepSeek API Key.' });
      }
      try {
        const text = await callDeepSeekChat({
          apiKey: deepSeekKey,
          model: modelId || DEFAULT_DEEPSEEK_MODEL,
          messages: [{ role: 'user', content: 'Hi! Please respond with "OK".' }],
          jsonMode: false,
        });
        const latencyMs = Date.now() - startTime;
        if (text) {
          return res.json({ success: true, latencyMs });
        }
        return res.json({ success: false, latencyMs, error: 'Không nhận được phản hồi từ DeepSeek.' });
      } catch (err: any) {
        const latencyMs = Date.now() - startTime;
        return res.json({ success: false, latencyMs, error: err?.message || 'Lỗi kết nối tới DeepSeek.' });
      }
    }

    if (provider === 'groq') {
      const groqKey = getRequestGroqKey(req);
      if (!groqKey) {
        return res.json({ success: false, latencyMs: 0, error: 'Vui lòng nhập Groq API Key.' });
      }
      try {
        const text = await callGroqChat({
          apiKey: groqKey,
          model: modelId || DEFAULT_GROQ_MODEL,
          messages: [{ role: 'user', content: 'Hi! Please respond with "OK".' }],
          jsonMode: false,
        });
        const latencyMs = Date.now() - startTime;
        if (text) {
          return res.json({ success: true, latencyMs });
        }
        return res.json({ success: false, latencyMs, error: 'Không nhận được phản hồi từ Groq.' });
      } catch (err: any) {
        const latencyMs = Date.now() - startTime;
        return res.json({ success: false, latencyMs, error: err?.message || 'Lỗi kết nối tới Groq.' });
      }
    }

    if (provider === 'openrouter') {
      const openRouterKey = getRequestOpenRouterKey(req);
      if (!openRouterKey) {
        return res.json({ success: false, latencyMs: 0, error: 'Vui lòng nhập OpenRouter API Key.' });
      }
      try {
        const text = await callOpenRouterChat({
          apiKey: openRouterKey,
          model: modelId || DEFAULT_OPENROUTER_MODEL,
          messages: [{ role: 'user', content: 'Hi! Please respond with "OK".' }],
          jsonMode: false,
          temperature: 0.7,
        });
        const latencyMs = Date.now() - startTime;
        if (text) {
          return res.json({ success: true, latencyMs });
        }
        return res.json({ success: false, latencyMs, error: 'Không nhận được phản hồi từ OpenRouter.' });
      } catch (err: any) {
        const latencyMs = Date.now() - startTime;
        return res.json({ success: false, latencyMs, error: err?.message || 'Lỗi kết nối tới OpenRouter.' });
      }
    }

    // Default Gemini
    try {
      const geminiKey = getRequestGeminiKey(req);
      if (!geminiKey) {
        return res.json({ success: false, latencyMs: 0, error: 'Vui lòng nhập Google Gemini API Key.' });
      }
      const response = await getGeminiClient(req).models.generateContent({
        model: modelId || DEFAULT_GEMINI_MODEL,
        contents: 'Hi! 1+1=?',
      });
      const latencyMs = Date.now() - startTime;
      if (response.text) {
        return res.json({ success: true, latencyMs });
      }
      return res.json({ success: false, latencyMs, error: 'Không nhận được phản hồi từ model.' });
    } catch (err: any) {
      const latencyMs = Date.now() - startTime;
      return res.json({ success: false, latencyMs, error: err?.message || 'Lỗi kết nối tới model.' });
    }
  });

  // POST /api/pdf/parse
  app.post('/api/pdf/parse', async (req: Request, res: Response) => {
    try {
      const { base64 } = req.body;
      if (!base64) {
        return res.status(400).json({ error: 'Thiếu dữ liệu file PDF (base64).' });
      }

      const buffer = Buffer.from(base64, 'base64');
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      const uint8Array = new Uint8Array(buffer);
      const loadingTask = pdfjs.getDocument({
        data: uint8Array,
        useSystemFonts: true,
        disableFontFace: true,
      });

      const doc = await loadingTask.promise;
      let fullText = '';
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        const strings = content.items
          .map((item: any) => item.str || '')
          .filter((s: string) => s.trim().length > 0);
        if (strings.length > 0) {
          fullText += `[Trang ${i}]\n${strings.join(' ')}\n\n`;
        }
      }

      return res.json({ text: fullText.trim(), pages: doc.numPages });
    } catch (err: any) {
      console.error('PDF Parse Error:', err);
      return res.status(500).json({ error: err?.message || 'Lỗi khi trích xuất nội dung từ PDF.' });
    }
  });

  // POST /api/quiz/generate
  app.post('/api/quiz/generate', async (req: Request, res: Response) => {
    try {
      const provider = getRequestProvider(req);
      const {
        topic,
        useSearch = false,
        historyContext,
        existingTopics,
        quizFormat = 'multiple_choice',
        documentContext = '',
        modelId,
      } = req.body;

      const prompt = `Hãy tạo 5 câu hỏi về chủ đề: "${topic}". 
        ${quizFormat === 'multiple_choice' ? 'Tất cả câu hỏi PHẢI là dạng trắc nghiệm (multiple_choice), mỗi câu có 4 đáp án và 1 đáp án đúng.' : ''}
        ${quizFormat === 'short_answer' ? 'Tất cả câu hỏi PHẢI là dạng trả lời ngắn (short_answer). Đáp án đúng (correctTextAnswer) phải cực kỳ ngắn gọn, ví dụ: 1 số, 1 phương trình, 1 từ. Nếu có tính toán ra số thập phân, TRONG ĐỀ BÀI hãy yêu cầu rõ làm tròn bao nhiêu chữ số và correctTextAnswer phải là kết quả đã làm tròn.' : ''}
        ${quizFormat === 'true_false' ? 'Tất cả câu hỏi PHẢI là dạng đúng sai (true_false). Mỗi câu có khoảng 4 ý/mệnh đề để chọn Đúng hoặc Sai.' : ''}
        ${quizFormat === 'mixed' ? 'Hãy trộn lẫn ngẫu nhiên giữa câu hỏi trắc nghiệm (multiple_choice), trả lời ngắn (short_answer) và đúng sai (true_false).' : ''}
        Ngôn ngữ: Tiếng Việt. SỬ DỤNG LaTeX cho các công thức, LUÔN bao bọc math bằng dấu $ (ví dụ $x^2$) hoặc $$ (khối hiển thị). NHƯNG LƯU Ý QUAN TRỌNG: vì bạn TRẢ VỀ CHUỖI JSON, bạn PHẢI escape ký tự backslash. Tức là chuỗi JSON phải chứa '\\\\frac' thay vì '\\frac', '\\\\sqrt' thay vì '\\sqrt'. Cực kỳ quan trọng để JSON parser không bị lỗi.
        
        HỖ TRỢ ĐỒ THỊ TOÁN HỌC (CHỈ DÙNG KHI CẦN THIẾT): Nếu câu hỏi có "bảng biến thiên" hoặc "đồ thị hàm số" đính kèm, đặt \`hasMathGraph: true\` và BẮT BUỘC khai báo object \`mathGraphConfig\`.
         - Hàm số (function_plot): Cung cấp \`expression\` bằng chuẩn LaTeX (Ví dụ: y = x^2 - 4x + 3 ĐÚNG, x^2 - 3*x +1 SAI).
         - Bảng biến thiên (variation_table): Điền đầy đủ mảng \`x\`, \`yPrime\`, \`y\`. KHÔNG ĐƯỢC BỎ TRỐNG.
        
        KHUYẾT ĐIỂM QUAN TRỌNG VỀ HÌNH VẼ: 
        1. TUYỆT ĐỐI KHÔNG sử dụng các từ ngữ như "như hình vẽ", "tham khảo hình bên", "đồ thị dưới đây" DÀNH CHO CÁC KHỐI HÌNH HỌC 3D (Ví dụ: Hình chóp, hình trụ, elip...). BẠN PHẢI MÔ TẢ HÌNH KHỐI BẰNG LỜI VĂN MỘT CÁCH TƯỜNG MINH.
        2. Nếu đề bài gốc có nói "cho bảng biến thiên như hình dưới đây", bạn BẮT BUỘC phải tự tạo ra \`mathGraphConfig\` (với type là \`variation_table\`) sao cho phản ánh chính xác chiều biến thiên.
        3. Nếu đề bài nói "đồ thị như hình dưới đây", bạn BẮT BUỘC tạo \`mathGraphConfig\` (type: \`function_plot\`) chứa phương trình chứa đồ thị đó (ví dụ y = x^3 - 3x^2 + 2).
        4. Nếu bạn không thể tự suy ra được biểu đồ hoặc hàm số, bạn TUYỆT ĐỐI KHÔNG ĐƯỢC sao chép y hệt câu hỏi, MÀ PHẢI TÌM/CHỌN CÂU HỎI KHÔNG CẦN HÌNH VẼ.

        ${documentContext ? `
        TÀI LIỆU THAM KHẢO (MA TRẬN ĐỀ / TÀI LIỆU TỪ NGƯỜI DÙNG):
        """
        ${documentContext}
        """
        ` : ''}

        ${existingTopics && existingTopics.length > 0 ? `
        DANH SÁCH CÁC CHỦ ĐỀ ĐÃ CÓ TRÊN BẢN ĐỒ TRI THỨC:
        ${existingTopics.map((t: string) => `- ${t}`).join('\n')}
        - Nếu chủ đề "${topic}" thuộc về một trong các chủ đề đã có ở trên, hãy trả về "standardizedTopic" là tên chủ đề đã có đó.
        ` : ''}

        ${historyContext ? `
        DỮ LIỆU TỪ BẢN ĐỒ TRI THỨC:
        - Điểm thông thạo hiện tại: ${historyContext.progress?.masteryScore || 0}/100.
        - Lỗi gần đây: ${historyContext.recentErrors.map((e: any) => `- Câu: ${e.question}`).join('\n')}
        ` : ''}

        QUAN TRỌNG: Định dạng LaTeX bằng dấu $ hoặc $$. Giải thích ngắn gọn (2-3 câu).
        
        CẤU TRÚC JSON BẮT BUỘC:
        {
          "standardizedTopic": "Tên chủ đề chuẩn hóa",
          "questions": [
            {
              "type": "multiple_choice" | "short_answer" | "true_false",
              "question": "Nội dung câu hỏi",
              "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"],
              "correctAnswerIndex": 0,
              "correctTextAnswer": "đáp án cho short_answer",
              "trueFalseQueries": [
                { "content": "mệnh đề", "isTrue": true, "explanation": "giải thích" }
              ],
              "explanation": "giải thích chi tiết",
              "hasMathGraph": false,
              "mathGraphConfig": { ... }
            }
          ]
        }
        
        CHỈ TRẢ VỀ DUY NHẤT 1 ĐỐI TƯỢNG JSON HỢP LỆ. KHÔNG KÈM TEXT NGOÀI.`;

      if (provider === 'opencode') {
        const openCodeKey = getRequestOpenCodeKey(req);
        const text = await callOpenCodeChat({
          apiKey: openCodeKey,
          model: modelId || DEFAULT_OPENCODE_MODEL,
          sessionId: getRequestOpenCodeSession(req),
          messages: [
            {
              role: 'system',
              content: 'Bạn là chuyên gia giáo dục tạo câu hỏi thi trắc nghiệm. BẮT BUỘC chỉ trả về duy nhất 1 JSON object theo định dạng được yêu cầu, không kèm bất kỳ giải thích mở đầu hay kết thúc nào. Mỗi câu hỏi BẮT BUỘC có "question" và "explanation" là chuỗi (không được bỏ trống hay bỏ qua trường nào).'
            },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        const cleaned = cleanJsonResponse(text);
        const data = JSON.parse(cleaned);
        return res.json({ ...data, questions: normalizeQuestions(data.questions) });
      }

      if (provider === 'groq' || provider === 'openrouter') {
        const text = await callGroqOrOpenRouterChat({
          provider,
          req,
          modelId,
          messages: [
            {
              role: 'system',
              content: 'Bạn là chuyên gia giáo dục tạo câu hỏi thi trắc nghiệm. BẮT BUỘC chỉ trả về duy nhất 1 JSON object theo định dạng được yêu cầu, không kèm bất kỳ giải thích mở đầu hay kết thúc nào. Mỗi câu hỏi BẮT BUỘC có "question" và "explanation" là chuỗi (không được bỏ trống hay bỏ qua trường nào).'
            },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        const cleaned = cleanJsonResponse(text);
        const data = JSON.parse(cleaned);
        return res.json({ ...data, questions: normalizeQuestions(data.questions) });
      }

      if (provider === 'deepseek') {
        const deepSeekKey = getRequestDeepSeekKey(req);
        const text = await callDeepSeekChat({
          apiKey: deepSeekKey,
          model: modelId || DEFAULT_DEEPSEEK_MODEL,
          messages: [
            {
              role: 'system',
              content: 'Bạn là chuyên gia giáo dục tạo câu hỏi thi trắc nghiệm. BẮT BUỘC chỉ trả về duy nhất 1 JSON object theo định dạng được yêu cầu, không kèm bất kỳ giải thích mở đầu hay kết thúc nào. Mỗi câu hỏi BẮT BUỘC có "question" và "explanation" là chuỗi (không được bỏ trống hay bỏ qua trường nào).'
            },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        const cleaned = cleanJsonResponse(text);
        const data = JSON.parse(cleaned);
        return res.json({ ...data, questions: normalizeQuestions(data.questions) });
      }

      // Gemini
      const config: any = {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            standardizedTopic: {
              type: Type.STRING,
              description: "Tên chủ đề chung, ngắn gọn và chuẩn hóa. Nếu có trong danh sách existingTopics thì BẮT BUỘC dùng tên đó."
            },
            questions: QUIZ_SCHEMA
          },
          required: ["standardizedTopic", "questions"]
        }
      };

      if (useSearch) {
        config.tools = [{ googleSearch: {} }];
      }

      const response = await getGeminiClient(req).models.generateContent({
        model: modelId || DEFAULT_GEMINI_MODEL,
        contents: prompt,
        config,
      });

      if (response.text) {
        const cleaned = cleanJsonResponse(response.text);
        const data = JSON.parse(cleaned);
        return res.json({ ...data, questions: normalizeQuestions(data.questions) });
      }
      return res.status(500).json({ error: 'Không nhận được dữ liệu từ AI.' });
    } catch (err: any) {
      console.error('Quiz Generation Error:', err);
      return res.status(500).json({ error: err?.message || 'Đã có lỗi xảy ra khi tạo câu hỏi.' });
    }
  });

  // POST /api/quiz/evaluate
  app.post('/api/quiz/evaluate', async (req: Request, res: Response) => {
    try {
      const provider = getRequestProvider(req);
      const { topic, questions, userAnswers, modelId } = req.body;
      let summary = `Chủ đề: ${topic}\n`;
      let correctCount = 0;

      questions.forEach((q: any, idx: number) => {
        const userAns = userAnswers[idx];
        let isCorrect = false;
        let correctDisplay = "";
        let userDisplay = "Chưa chọn";

        if (q.type === 'short_answer') {
          const canonicalCorrect = (q.correctTextAnswer || "").trim().toLowerCase();
          const userMatched = typeof userAns === 'string' ? userAns.trim().toLowerCase() : "";
          isCorrect = canonicalCorrect !== "" && canonicalCorrect === userMatched;
          correctDisplay = q.correctTextAnswer || "";
          if (typeof userAns === 'string') userDisplay = userAns;
        } else {
          isCorrect = userAns === q.correctAnswerIndex;
          correctDisplay = q.options && q.correctAnswerIndex !== undefined ? q.options[q.correctAnswerIndex] : "";
          if (typeof userAns === 'number' && q.options) {
            userDisplay = q.options[userAns];
          }
        }

        if (isCorrect) correctCount++;

        summary += `Câu ${idx + 1}: ${q.question}\n`;
        summary += `- Đáp án đúng: ${correctDisplay}\n`;
        summary += `- Người dùng chọn: ${userDisplay}\n`;
        summary += `- Kết quả: ${isCorrect ? "Đúng" : "Sai"}\n\n`;
      });

      const prompt = `Dựa trên kết quả bài làm trắc nghiệm sau đây, hãy phân tích điểm mạnh và điểm yếu của người dùng:
        ${summary}
        
        Trả về JSON với cấu trúc:
        {
          "strengths": ["Điểm mạnh 1", "Điểm mạnh 2"],
          "weaknesses": ["Điểm yếu 1", "Điểm yếu 2"],
          "advice": "Lời khuyên tổng quát ngắn gọn dưới 50 từ"
        }`;

      if (provider === 'opencode') {
        const openCodeKey = getRequestOpenCodeKey(req);
        const text = await callOpenCodeChat({
          apiKey: openCodeKey,
          model: modelId || DEFAULT_OPENCODE_MODEL,
          sessionId: getRequestOpenCodeSession(req),
          messages: [
            {
              role: 'system',
              content: 'Bạn là giáo viên phân tích bài thi học sinh. Trả về đúng 1 JSON object gồm strengths, weaknesses, advice.'
            },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        const analysis = JSON.parse(cleanJsonResponse(text));
        return res.json({
          score: correctCount,
          total: questions.length,
          strengths: analysis.strengths || [],
          weaknesses: analysis.weaknesses || [],
          advice: analysis.advice || '',
        });
      }

      if (provider === 'groq' || provider === 'openrouter') {
        const text = await callGroqOrOpenRouterChat({
          provider,
          req,
          modelId,
          messages: [
            {
              role: 'system',
              content: 'Bạn là giáo viên phân tích bài thi học sinh. Trả về đúng 1 JSON object gồm strengths, weaknesses, advice.'
            },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        const analysis = JSON.parse(cleanJsonResponse(text));
        return res.json({
          score: correctCount,
          total: questions.length,
          strengths: analysis.strengths || [],
          weaknesses: analysis.weaknesses || [],
          advice: analysis.advice || '',
        });
      }

      if (provider === 'deepseek') {
        const deepSeekKey = getRequestDeepSeekKey(req);
        const text = await callDeepSeekChat({
          apiKey: deepSeekKey,
          model: modelId || DEFAULT_DEEPSEEK_MODEL,
          messages: [
            {
              role: 'system',
              content: 'Bạn là giáo viên phân tích bài thi học sinh. Trả về đúng 1 JSON object gồm strengths, weaknesses, advice.'
            },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        const analysis = JSON.parse(cleanJsonResponse(text));
        return res.json({
          score: correctCount,
          total: questions.length,
          strengths: analysis.strengths || [],
          weaknesses: analysis.weaknesses || [],
          advice: analysis.advice || '',
        });
      }

      // Gemini
      const response = await getGeminiClient(req).models.generateContent({
        model: modelId || DEFAULT_GEMINI_MODEL,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
              advice: { type: Type.STRING }
            },
            required: ["strengths", "weaknesses", "advice"]
          }
        }
      });

      if (response.text) {
        const analysis = JSON.parse(cleanJsonResponse(response.text));
        return res.json({
          score: correctCount,
          total: questions.length,
          strengths: analysis.strengths,
          weaknesses: analysis.weaknesses,
          advice: analysis.advice,
        });
      }
      return res.status(500).json({ error: 'Không thể đánh giá kết quả.' });
    } catch (err: any) {
      console.error('Evaluation Error:', err);
      return res.status(500).json({ error: err?.message || 'Lỗi khi đánh giá bài làm.' });
    }
  });

  // POST /api/quiz/generate-more
  app.post('/api/quiz/generate-more', async (req: Request, res: Response) => {
    try {
      const provider = getRequestProvider(req);
      const {
        topic,
        currentQuestions,
        count,
        difficulty,
        type,
        weaknesses,
        useSearch = false,
        quizFormat = 'multiple_choice',
        documentContext = '',
        modelId,
      } = req.body;

      let promptContext = `Chủ đề chính: "${topic}".\n`;
      const diffMap: Record<string, string> = {
        easy: 'Dễ hơn so với các câu trước, tập trung vào kiến thức cơ bản.',
        medium: 'Tương đương với các câu trước.',
        hard: 'Khó hơn, đòi hỏi tư duy sâu hơn hoặc kiến thức ngách.'
      };

      promptContext += `Mức độ khó yêu cầu: ${diffMap[difficulty] || diffMap.medium}\n`;

      if (type === 'improvement' && weaknesses && weaknesses.length > 0) {
        promptContext += `Mục tiêu: Cải thiện các điểm yếu sau của người dùng: ${weaknesses.join(', ')}.\n`;
      } else {
        promptContext += `Mục tiêu: Mở rộng kiến thức tương tự các câu hỏi trước.\n`;
      }

      promptContext += `Vui lòng tạo ${count} câu hỏi mới.\n`;
      promptContext += `${quizFormat === 'multiple_choice' ? 'Tất cả câu hỏi PHẢI là dạng trắc nghiệm (multiple_choice), mỗi câu có 4 đáp án và 1 đáp án đúng.' : ''}\n`;
      promptContext += `${quizFormat === 'short_answer' ? 'Tất cả câu hỏi PHẢI là dạng trả lời ngắn (short_answer).' : ''}\n`;
      promptContext += `${quizFormat === 'true_false' ? 'Tất cả câu hỏi PHẢI là dạng đúng sai (true_false).' : ''}\n`;
      promptContext += `${quizFormat === 'mixed' ? 'Hãy trộn lẫn ngẫu nhiên giữa trắc nghiệm, trả lời ngắn và đúng sai.' : ''}\n`;

      promptContext += `QUAN TRỌNG: Định dạng LaTeX bằng dấu $ hoặc $$. Escape backslash trong chuỗi JSON (ví dụ '\\\\frac').\n`;
      promptContext += `HỖ TRỢ ĐỒ THỊ: Nếu có hàm số hoặc bảng biến thiên, đặt \`hasMathGraph: true\` và khai báo \`mathGraphConfig\`.\n`;

      if (documentContext) {
        promptContext += `\nTÀI LIỆU THAM KHẢO:\n"""\n${documentContext}\n"""\n`;
      }

      if (currentQuestions && currentQuestions.length > 0) {
        promptContext += `\nDANH SÁCH CÂU HỎI ĐÃ CÓ:\n`;
        currentQuestions.forEach((q: any, idx: number) => {
          let answerText = q.type === 'short_answer' ? (q.correctTextAnswer || '') : (q.options && q.correctAnswerIndex !== undefined ? q.options[q.correctAnswerIndex] : '');
          promptContext += `- Câu ${idx + 1}: ${q.question} (Đáp án: ${answerText})\n`;
        });
      }

      promptContext += `\nCHỈ trả về JSON array gồm các câu hỏi. Không thêm bất kỳ text nào ngoài JSON array.`;

      if (provider === 'opencode') {
        const openCodeKey = getRequestOpenCodeKey(req);
        const text = await callOpenCodeChat({
          apiKey: openCodeKey,
          model: modelId || DEFAULT_OPENCODE_MODEL,
          sessionId: getRequestOpenCodeSession(req),
          messages: [
            {
              role: 'system',
              content: 'Bạn là chuyên gia giáo dục. Trả về đúng 1 JSON array (hoặc object chứa key questions là array) các câu hỏi trắc nghiệm mới, không kèm văn bản nào khác. Mỗi câu BẮT BUỘC có "question" và "explanation" là chuỗi.'
            },
            { role: 'user', content: promptContext }
          ],
          jsonMode: true,
        });

        const cleaned = cleanJsonResponse(text);
        const parsed = JSON.parse(cleaned);
        const questionsArray = Array.isArray(parsed) ? parsed : (parsed.questions || []);
        return res.json(normalizeQuestions(questionsArray));
      }

      if (provider === 'groq' || provider === 'openrouter') {
        const text = await callGroqOrOpenRouterChat({
          provider,
          req,
          modelId,
          messages: [
            {
              role: 'system',
              content: 'Bạn là chuyên gia giáo dục. Trả về đúng 1 JSON array (hoặc object chứa key questions là array) các câu hỏi trắc nghiệm mới, không kèm văn bản nào khác. Mỗi câu BẮT BUỘC có "question" và "explanation" là chuỗi.'
            },
            { role: 'user', content: promptContext }
          ],
          jsonMode: true,
        });

        const cleaned = cleanJsonResponse(text);
        const parsed = JSON.parse(cleaned);
        const questionsArray = Array.isArray(parsed) ? parsed : (parsed.questions || []);
        return res.json(normalizeQuestions(questionsArray));
      }

      if (provider === 'deepseek') {
        const deepSeekKey = getRequestDeepSeekKey(req);
        const text = await callDeepSeekChat({
          apiKey: deepSeekKey,
          model: modelId || DEFAULT_DEEPSEEK_MODEL,
          messages: [
            {
              role: 'system',
              content: 'Bạn là chuyên gia giáo dục. Trả về đúng 1 JSON array (hoặc object chứa key questions là array) các câu hỏi trắc nghiệm mới, không kèm văn bản nào khác. Mỗi câu BẮT BUỘC có "question" và "explanation" là chuỗi.'
            },
            { role: 'user', content: promptContext }
          ],
          jsonMode: true,
        });

        const cleaned = cleanJsonResponse(text);
        const parsed = JSON.parse(cleaned);
        const questionsArray = Array.isArray(parsed) ? parsed : (parsed.questions || []);
        return res.json(normalizeQuestions(questionsArray));
      }

      // Gemini
      const config: any = {
        responseMimeType: 'application/json',
        responseSchema: QUIZ_SCHEMA,
      };

      if (useSearch) {
        config.tools = [{ googleSearch: {} }];
      }

      const response = await getGeminiClient(req).models.generateContent({
        model: modelId || DEFAULT_GEMINI_MODEL,
        contents: promptContext,
        config,
      });

      if (response.text) {
        return res.json(normalizeQuestions(JSON.parse(cleanJsonResponse(response.text))));
      }
      return res.status(500).json({ error: 'Không nhận được câu hỏi mới.' });
    } catch (err: any) {
      console.error('Generate More Error:', err);
      return res.status(500).json({ error: err?.message || 'Lỗi khi tạo thêm câu hỏi.' });
    }
  });

  // POST /api/quiz/from-bank
  // Rewrites the stem + explanation of questions whose answers are already
  // verified in a source document. The answer/options are never generated here.
  app.post('/api/quiz/from-bank', async (req: Request, res: Response) => {
    try {
      const provider = getRequestProvider(req);
      const { sources, modelId } = req.body;

      if (!Array.isArray(sources) || sources.length === 0) {
        return res.status(400).json({ error: 'Thiếu danh sách câu hỏi nguồn.' });
      }

      const cleanSources = sources
        .slice(0, 60)
        .map((source: any) => ({
          id: Number(source?.id),
          question: typeof source?.question === 'string' ? source.question.trim() : '',
          correctAnswer: typeof source?.correctAnswer === 'string' ? source.correctAnswer.trim() : '',
        }))
        .filter((source: any) => Number.isFinite(source.id) && source.question);

      if (cleanSources.length === 0) {
        return res.status(400).json({ error: 'Danh sách câu hỏi nguồn không hợp lệ.' });
      }

      const prompt = `Dưới đây là các câu hỏi đã có ĐÁP ÁN ĐÚNG được xác minh từ tài liệu gốc.

Với MỖI câu, chỉ làm đúng 2 việc:
1. Diễn đạt lại phần câu hỏi cho tự nhiên, rõ ràng hơn. Giữ nguyên 100% ý nghĩa, dữ kiện, phạm vi và mức độ khó; không thêm, bớt hoặc đổi số liệu.
2. Viết giải thích ngắn (1-2 câu) vì sao đáp án đã cho là đúng, dựa trên kiến thức chuẩn của chủ đề.

QUY TẮC BẮT BUỘC:
- KHÔNG được đổi đáp án đúng.
- KHÔNG được tạo câu hỏi mới ngoài danh sách.
- KHÔNG được thay đổi nội dung các lựa chọn.
- Không nhắc đến "tài liệu" trong phần giải thích.

CHỈ trả về duy nhất 1 JSON object theo cấu trúc:
{"items":[{"sourceId":<số nguyên>,"question":"<câu hỏi diễn đạt lại>","explanation":"<giải thích>"}]}

DANH SÁCH CÂU HỎI:
${cleanSources.map((source: any) => `- sourceId: ${source.id}\n  Câu hỏi gốc: ${source.question}\n  Đáp án đúng: ${source.correctAnswer}`).join('\n')}`;

      const system = 'Bạn là chuyên gia giáo dục. BẮT BUỘC chỉ trả về đúng 1 JSON object theo định dạng được yêu cầu, không kèm văn bản nào khác.';

      const data = await callAIJson({ provider, req, modelId, system, prompt, temperature: 0.2 });
      const rawItems = Array.isArray(data?.items) ? data.items : [];
      const items = rawItems
        .map((item: any) => ({
          sourceId: Number(item?.sourceId),
          question: typeof item?.question === 'string' ? item.question.trim() : '',
          explanation: typeof item?.explanation === 'string' ? item.explanation.trim() : '',
        }))
        .filter((item: any) =>
          Number.isFinite(item.sourceId) &&
          item.question &&
          cleanSources.some((source: any) => source.id === item.sourceId)
        );

      return res.json({ items });
    } catch (err: any) {
      console.error('Paraphrase Bank Error:', err);
      return res.status(500).json({ error: err?.message || 'Lỗi khi diễn đạt lại câu hỏi.' });
    }
  });

  // POST /api/quiz/variants
  // Creates new variants of questions the user answered incorrectly, then
  // verifies the correct option by matching the original answer text. Variants
  // that fail verification are dropped and the client falls back to the original.
  app.post('/api/quiz/variants', async (req: Request, res: Response) => {
    try {
      const provider = getRequestProvider(req);
      const { sources, modelId, difficulty = 'medium' } = req.body;

      if (!Array.isArray(sources) || sources.length === 0) {
        return res.status(400).json({ error: 'Thiếu danh sách câu hỏi cần cải thiện.' });
      }

      const cleanSources = sources
        .slice(0, 20)
        .map((source: any, index: number) => {
          const options = Array.isArray(source?.options)
            ? source.options.map((option: any) => (typeof option === 'string' ? option.trim() : option == null ? '' : String(option)))
            : [];
          const answerIndex = Number(source?.correctAnswerIndex);
          const correctAnswer = Number.isInteger(answerIndex) && answerIndex >= 0 && answerIndex < options.length
            ? options[answerIndex]
            : '';
          return {
            sourceId: index,
            question: typeof source?.question === 'string' ? source.question.trim() : '',
            options,
            correctAnswer,
            explanation: typeof source?.explanation === 'string' ? source.explanation.trim() : ''
          };
        })
        .filter((source: any) =>
          source.question &&
          source.options.length >= 2 &&
          source.correctAnswer &&
          new Set(source.options.map((option: string) => option.toLowerCase().replace(/\s+/g, ' ').trim())).size === source.options.length
        );

      if (cleanSources.length === 0) {
        return res.status(400).json({ error: 'Không có câu hỏi trắc nghiệm hợp lệ để tạo biến thể.' });
      }

      const difficultyText: Record<string, string> = {
        easy: 'Mức độ dễ hơn câu gốc, tập trung vào kiến thức cơ bản.',
        medium: 'Mức độ tương đương câu gốc.',
        hard: 'Mức độ khó hơn, yêu cầu vận dụng sâu hơn.'
      };

      const prompt = `Bạn là chuyên gia giáo dục. Dưới đây là các câu hỏi mà học sinh đã làm SAI, kèm đáp án đúng gốc.

Với MỖI câu, hãy tạo đúng 1 biến thể MỚI:
- Đổi cách diễn đạt câu hỏi và/hoặc bối cảnh, nhưng giữ nguyên khái niệm/kiến thức được kiểm tra.
- Tạo 4 lựa chọn mới; 3 lựa chọn là phương án nhiễu hợp lý nhưng sai rõ ràng.
- BẮT BUỘC một lựa chọn phải GIỮ NGUYÊN VĂN đáp án đúng gốc (sao chép chính xác từng ký tự, không thêm bớt dấu câu).
- Không dùng "tất cả các đáp án trên", "không có đáp án đúng".
- ${difficultyText[difficulty] || difficultyText.medium}

CHỈ trả về duy nhất 1 JSON object:
{"items":[{"sourceId":<sourceId>,"question":"...","options":["...","...","...","..."],"correctAnswerIndex":<0-3>,"explanation":"<giải thích ngắn vì sao đáp án đúng>"}]}

DANH SÁCH CÂU SAI:
${cleanSources.map((source: any) => `- sourceId: ${source.sourceId}
  Câu hỏi gốc: ${source.question}
  ĐÁP ÁN ĐÚNG GỐC (phải giữ nguyên văn trong options): "${source.correctAnswer}"
  Các lựa chọn gốc: ${source.options.join(' | ')}`).join('\n')}`;

      const system = 'Bạn là chuyên gia giáo dục. BẮT BUỘC chỉ trả về đúng 1 JSON object theo định dạng được yêu cầu, không kèm văn bản nào khác.';

      const data = await callAIJson({ provider, req, modelId, system, prompt, temperature: 0.2 });
      const rawItems = Array.isArray(data?.items) ? data.items : [];

      const normalizeAnswer = (value: string): string =>
        value
          .toLowerCase()
          .replace(/[“”"'`]/g, '')
          .replace(/[.,;:!?]+$/g, '')
          .replace(/\s+/g, ' ')
          .trim();

      const tokenSet = (value: string): Set<string> =>
        new Set(normalizeAnswer(value).split(' ').filter(Boolean));

      const similarity = (a: string, b: string): number => {
        const setA = tokenSet(a);
        const setB = tokenSet(b);
        if (setA.size === 0 || setB.size === 0) return 0;
        let intersection = 0;
        setA.forEach(token => {
          if (setB.has(token)) intersection += 1;
        });
        return intersection / (setA.size + setB.size - intersection);
      };

      const items = rawItems
        .map((item: any) => {
          const sourceId = Number(item?.sourceId);
          const source = cleanSources.find((candidate: any) => candidate.sourceId === sourceId);
          if (!source) return null;

          const options = Array.isArray(item?.options)
            ? item.options.map((option: any) => (typeof option === 'string' ? option.trim() : option == null ? '' : String(option)))
            : [];

          if (options.length < 2) return null;
          if (new Set(options.map(normalizeAnswer)).size !== options.length) return null;

          // 1) Exact (normalized) match with the original correct answer.
          let verifiedIndex = options.findIndex(option => normalizeAnswer(option) === normalizeAnswer(source.correctAnswer));

          // 2) Fallback: the model may rephrase the answer slightly. Pick the
          // option closest to the original answer text, requiring high overlap.
          if (verifiedIndex < 0) {
            const scores = options.map(option => similarity(option, source.correctAnswer));
            const bestScore = Math.max(...scores);
            if (bestScore >= 0.5) {
              verifiedIndex = scores.indexOf(bestScore);
            }
          }

          if (verifiedIndex < 0) return null;

          return {
            sourceId,
            question: typeof item?.question === 'string' && item.question.trim() ? item.question.trim() : source.question,
            options,
            correctAnswerIndex: verifiedIndex,
            explanation: typeof item?.explanation === 'string' ? item.explanation.trim() : ''
          };
        })
        .filter(Boolean);

      return res.json({ items });
    } catch (err: any) {
      console.error('Variants Error:', err);
      return res.status(500).json({ error: err?.message || 'Lỗi khi tạo biến thể câu hỏi.' });
    }
  });

  // POST /api/study/generate
  app.post('/api/study/generate', async (req: Request, res: Response) => {
    try {
      const provider = getRequestProvider(req);
      const { topic, documentContext = '', modelId } = req.body;
      let prompt = `Hãy đóng vai một chuyên gia giáo dục. Nhiệm vụ của bạn là soạn thảo tài liệu học tập chi tiết về chủ đề: "${topic}".
      
      Yêu cầu cấu trúc:
      1. Tiêu đề rõ ràng (title).
      2. Giới thiệu tổng quan (introduction).
      3. Chia thành các mục lớn (sections: [{ heading, content }]) logic, chi tiết. Sử dụng **text** để đánh dấu các ý quan trọng.
      4. Kết luận (conclusion).
      
      ${documentContext ? `\nTÀI LIỆU THAM KHẢO TỪ NGƯỜI DÙNG:\n"""\n${documentContext}\n"""\nHãy tổng hợp và biên soạn tài liệu học tập dựa trên nội dung tài liệu này.\n` : ''}
      
      Ngôn ngữ: Tiếng Việt. Định dạng LaTeX công thức toán học và escape backslash trong JSON.
      Trả về JSON.`;

      if (provider === 'opencode') {
        const openCodeKey = getRequestOpenCodeKey(req);
        const text = await callOpenCodeChat({
          apiKey: openCodeKey,
          model: modelId || DEFAULT_OPENCODE_MODEL,
          sessionId: getRequestOpenCodeSession(req),
          messages: [
            {
              role: 'system',
              content: 'Bạn là chuyên gia giáo dục. Trả về đúng 1 JSON object gồm title, introduction, sections, conclusion.'
            },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        return res.json(JSON.parse(cleanJsonResponse(text)));
      }

      if (provider === 'groq' || provider === 'openrouter') {
        const text = await callGroqOrOpenRouterChat({
          provider,
          req,
          modelId,
          messages: [
            {
              role: 'system',
              content: 'Bạn là chuyên gia giáo dục. Trả về đúng 1 JSON object gồm title, introduction, sections, conclusion.'
            },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        return res.json(JSON.parse(cleanJsonResponse(text)));
      }

      if (provider === 'deepseek') {
        const deepSeekKey = getRequestDeepSeekKey(req);
        const text = await callDeepSeekChat({
          apiKey: deepSeekKey,
          model: modelId || DEFAULT_DEEPSEEK_MODEL,
          messages: [
            {
              role: 'system',
              content: 'Bạn là chuyên gia giáo dục. Trả về đúng 1 JSON object gồm title, introduction, sections, conclusion.'
            },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        return res.json(JSON.parse(cleanJsonResponse(text)));
      }

      // Gemini
      const response = await getGeminiClient(req).models.generateContent({
        model: modelId || DEFAULT_GEMINI_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: STUDY_SCHEMA,
        },
      });

      if (response.text) {
        return res.json(JSON.parse(cleanJsonResponse(response.text)));
      }
      return res.status(500).json({ error: 'Không nhận được tài liệu học tập.' });
    } catch (err: any) {
      console.error('Generate Study Material Error:', err);
      return res.status(500).json({ error: err?.message || 'Lỗi khi tạo tài liệu học tập.' });
    }
  });

  // POST /api/algorithm/generate
  app.post('/api/algorithm/generate', async (req: Request, res: Response) => {
    try {
      const provider = getRequestProvider(req);
      const { topic, modelId } = req.body;
      const prompt = `Hãy đóng vai một Giảng viên Khoa học Máy tính. Tạo bài kiểm tra trắc nghiệm Đúng/Sai về thuật toán và cấu trúc dữ liệu.
      CHỦ ĐỀ: "${topic || ''}".
      Nếu trống, chọn ngẫu nhiên một thuật toán nâng cao (Quick Sort, Merge Sort, Dijkstra, DP, BST, Backtracking, etc.).
      
      YÊU CẦU:
      1. code_snippet (Python chuẩn PEP8).
      2. questions: 4 mệnh đề Đúng/Sai (id, content, correct_answer: "Đ" | "S", explanation).
      
      Trả về JSON dạng:
      {
        "algorithm_name": "...",
        "language": "python",
        "code_snippet": "...",
        "questions": [
          { "id": "a", "content": "...", "correct_answer": "Đ", "explanation": "..." }
        ]
      }`;

      if (provider === 'opencode') {
        const openCodeKey = getRequestOpenCodeKey(req);
        const text = await callOpenCodeChat({
          apiKey: openCodeKey,
          model: modelId || DEFAULT_OPENCODE_MODEL,
          sessionId: getRequestOpenCodeSession(req),
          messages: [
            {
              role: 'system',
              content: 'Bạn là giảng viên khoa học máy tính. Trả về đúng 1 JSON object theo cấu trúc algorithm_name, language, code_snippet, questions.'
            },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        return res.json(JSON.parse(cleanJsonResponse(text)));
      }

      if (provider === 'groq' || provider === 'openrouter') {
        const text = await callGroqOrOpenRouterChat({
          provider,
          req,
          modelId,
          messages: [
            {
              role: 'system',
              content: 'Bạn là giảng viên khoa học máy tính. Trả về đúng 1 JSON object theo cấu trúc algorithm_name, language, code_snippet, questions.'
            },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        return res.json(JSON.parse(cleanJsonResponse(text)));
      }

      if (provider === 'deepseek') {
        const deepSeekKey = getRequestDeepSeekKey(req);
        const text = await callDeepSeekChat({
          apiKey: deepSeekKey,
          model: modelId || DEFAULT_DEEPSEEK_MODEL,
          messages: [
            {
              role: 'system',
              content: 'Bạn là giảng viên khoa học máy tính. Trả về đúng 1 JSON object theo cấu trúc algorithm_name, language, code_snippet, questions.'
            },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        return res.json(JSON.parse(cleanJsonResponse(text)));
      }

      // Gemini
      const response = await getGeminiClient(req).models.generateContent({
        model: modelId || DEFAULT_GEMINI_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: ALGO_SCHEMA,
        },
      });

      if (response.text) {
        return res.json(JSON.parse(cleanJsonResponse(response.text)));
      }
      return res.status(500).json({ error: 'Không tạo được bài tập thuật toán.' });
    } catch (err: any) {
      console.error('Generate Algorithm Quiz Error:', err);
      return res.status(500).json({ error: err?.message || 'Lỗi khi tạo bài tập thuật toán.' });
    }
  });

  // POST /api/topics/analyze-and-merge
  app.post('/api/topics/analyze-and-merge', async (req: Request, res: Response) => {
    try {
      const provider = getRequestProvider(req);
      const { topics, modelId } = req.body;
      if (!topics || topics.length === 0) return res.json({});

      const prompt = `Phân tích danh sách chủ đề:
        ${topics.map((t: string) => `- ${t}`).join('\n')}
        Trả về JSON object key là chủ đề gốc, value là chủ đề chuẩn hóa.`;

      if (provider === 'opencode') {
        const openCodeKey = getRequestOpenCodeKey(req);
        const text = await callOpenCodeChat({
          apiKey: openCodeKey,
          model: modelId || DEFAULT_OPENCODE_MODEL,
          sessionId: getRequestOpenCodeSession(req),
          messages: [
            { role: 'system', content: 'Trả về đúng 1 JSON object biểu diễn map các chủ đề.' },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        return res.json(JSON.parse(cleanJsonResponse(text)));
      }

      if (provider === 'groq' || provider === 'openrouter') {
        const text = await callGroqOrOpenRouterChat({
          provider,
          req,
          modelId,
          messages: [
            { role: 'system', content: 'Trả về đúng 1 JSON object biểu diễn map các chủ đề.' },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        return res.json(JSON.parse(cleanJsonResponse(text)));
      }

      if (provider === 'deepseek') {
        const deepSeekKey = getRequestDeepSeekKey(req);
        const text = await callDeepSeekChat({
          apiKey: deepSeekKey,
          model: modelId || DEFAULT_DEEPSEEK_MODEL,
          messages: [
            { role: 'system', content: 'Trả về đúng 1 JSON object biểu diễn map các chủ đề.' },
            { role: 'user', content: prompt }
          ],
          jsonMode: true,
        });

        return res.json(JSON.parse(cleanJsonResponse(text)));
      }

      // Gemini
      const response = await getGeminiClient(req).models.generateContent({
        model: modelId || DEFAULT_GEMINI_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            additionalProperties: { type: Type.STRING },
          },
        },
      });

      if (response.text) {
        return res.json(JSON.parse(cleanJsonResponse(response.text)));
      }
      return res.json({});
    } catch (err: any) {
      console.error('Analyze and Merge Topics Error:', err);
      return res.json({});
    }
  });

  // POST /api/feynman/chat
  app.post('/api/feynman/chat', async (req: Request, res: Response) => {
    try {
      const provider = getRequestProvider(req);
      const { messages, concept, modelId } = req.body;
      const systemPrompt = `Bạn là một trợ lý học tập áp dụng Kỹ thuật Feynman. 
        Nhiệm vụ của bạn là giúp người dùng hiểu sâu khái niệm: "${concept}" bằng cách yêu cầu họ giải thích như cho một đứa trẻ 5 tuổi.
        Phản hồi ngắn gọn, thân thiện (dưới 100 từ). Chỉ dùng LaTeX cho công thức toán học.`;

      const lastMessage = messages && messages.length > 0 ? messages[messages.length - 1].content : '';

      if (provider === 'opencode') {
        const openCodeKey = getRequestOpenCodeKey(req);
        const ocMessages = [
          { role: 'system', content: systemPrompt },
          ...(messages || []).map((m: any) => ({
            role: m.role === 'user' ? 'user' : 'assistant',
            content: m.content
          }))
        ];

        const text = await callOpenCodeChat({
          apiKey: openCodeKey,
          model: modelId || DEFAULT_OPENCODE_MODEL,
          sessionId: getRequestOpenCodeSession(req),
          messages: ocMessages,
          jsonMode: false,
        });

        return res.json({ text: text || 'Xin lỗi, tôi không thể phản hồi lúc này.' });
      }

      if (provider === 'groq' || provider === 'openrouter') {
        const chatMessages = [
          { role: 'system', content: systemPrompt },
          ...(messages || []).map((m: any) => ({
            role: m.role === 'user' ? 'user' : 'assistant',
            content: m.content
          }))
        ];

        const text = await callGroqOrOpenRouterChat({
          provider,
          req,
          modelId,
          messages: chatMessages,
          jsonMode: false,
        });

        return res.json({ text: text || 'Xin lỗi, tôi không thể phản hồi lúc này.' });
      }

      if (provider === 'deepseek') {
        const deepSeekKey = getRequestDeepSeekKey(req);
        const dsMessages = [
          { role: 'system', content: systemPrompt },
          ...(messages || []).map((m: any) => ({
            role: m.role === 'user' ? 'user' : 'assistant',
            content: m.content
          }))
        ];

        const text = await callDeepSeekChat({
          apiKey: deepSeekKey,
          model: modelId || DEFAULT_DEEPSEEK_MODEL,
          messages: dsMessages,
          jsonMode: false,
        });

        return res.json({ text: text || 'Xin lỗi, tôi không thể phản hồi lúc này.' });
      }

      // Gemini
      const history = (messages || []).slice(0, -1).map((m: any) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }],
      }));

      const chat = getGeminiClient(req).chats.create({
        model: modelId || DEFAULT_GEMINI_MODEL,
        config: {
          systemInstruction: systemPrompt,
        },
        history: history as any,
      });

      const chatResponse = await chat.sendMessage({ message: lastMessage });
      return res.json({ text: chatResponse.text || 'Xin lỗi, tôi không thể phản hồi lúc này.' });
    } catch (err: any) {
      console.error('Chat Error:', err);
      return res.status(500).json({ error: err?.message || 'Lỗi khi trò chuyện với AI.' });
    }
  });

  // Client handling
  // Serve the built SPA when NODE_ENV=production, or when started via `npm start`
  // (used by hosts like Render) and a build already exists in dist/.
  // `npm run dev` keeps using Vite middleware regardless of a stale dist/.
  const distDir = path.resolve(__dirname, 'dist');
  const hasBuiltClient = fs.existsSync(path.join(distDir, 'index.html'));
  const serveStaticClient =
    hasBuiltClient &&
    (process.env.NODE_ENV === 'production' || process.env.npm_lifecycle_event === 'start');

  if (serveStaticClient) {
    app.use(express.static(distDir));
    // SPA fallback. Express 5 no longer accepts app.get('*'), so use middleware.
    app.use((req: Request, res: Response, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API route not found.' });
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(Number(port), '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer();
