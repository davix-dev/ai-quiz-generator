import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Settings, 
  Cpu, 
  Zap, 
  Brain, 
  Rocket,
  Globe,
  Check, 
  Search, 
  RefreshCw, 
  AlertCircle, 
  Sparkles, 
  Info, 
  X, 
  Activity,
  RotateCcw,
  CheckCircle2,
  ExternalLink,
  Key,
  Eye,
  EyeOff,
  Save,
  Trash2
} from 'lucide-react';
import { GeminiModelInfo, AIProvider, DeepSeekModelInfo, GroqModelInfo, OpenRouterModelInfo, OpenCodeModelInfo } from '../types';
import { 
  getActiveModel, 
  setActiveModel, 
  fetchAvailableModels, 
  testModelConnection,
  getActiveProvider,
  setActiveProvider,
  getDeepSeekApiKey,
  setDeepSeekApiKey,
  getActiveDeepSeekModel,
  setActiveDeepSeekModel,
  getActiveGeminiModel,
  setActiveGeminiModel,
  getGeminiApiKey,
  setGeminiApiKey,
  getDeepSeekPresetModels,
  getOpenCodeApiKey,
  setOpenCodeApiKey,
  getActiveOpenCodeModel,
  setActiveOpenCodeModel,
  getOpenCodePresetModels,
  fetchAvailableOpenCodeModels,
  getGroqApiKey,
  setGroqApiKey,
  getActiveGroqModel,
  setActiveGroqModel,
  getGroqPresetModels,
  fetchAvailableGroqModels,
  getOpenRouterApiKey,
  setOpenRouterApiKey,
  getActiveOpenRouterModel,
  setActiveOpenRouterModel,
  getOpenRouterPresetModels,
  fetchAvailableOpenRouterModels,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_DEEPSEEK_MODEL,
  DEFAULT_OPENCODE_MODEL,
  DEFAULT_GROQ_MODEL,
  DEFAULT_OPENROUTER_MODEL
} from '../services/geminiService';

interface ModelSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onModelChanged?: (newModel: string, provider?: AIProvider) => void;
}

export const ModelSettingsModal: React.FC<ModelSettingsModalProps> = ({
  isOpen,
  onClose,
  onModelChanged
}) => {
  const [provider, setProviderState] = useState<AIProvider>(getActiveProvider());
  
  // Gemini States
  const [geminiModelId, setGeminiModelId] = useState<string>(getActiveGeminiModel());
  const [geminiModels, setGeminiModels] = useState<GeminiModelInfo[]>([]);
  const [geminiLoading, setGeminiLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [customGeminiInput, setCustomGeminiInput] = useState<string>('');
  const [geminiKey, setGeminiKeyState] = useState<string>(getGeminiApiKey());
  const [showGeminiKey, setShowGeminiKey] = useState<boolean>(false);
  const [geminiKeySavedMessage, setGeminiKeySavedMessage] = useState<string | null>(null);

  // DeepSeek States
  const [deepSeekKey, setDeepSeekKeyState] = useState<string>(getDeepSeekApiKey());
  const [showApiKey, setShowApiKey] = useState<boolean>(false);
  const [deepSeekModelId, setDeepSeekModelId] = useState<string>(getActiveDeepSeekModel());
  const [customDeepSeekInput, setCustomDeepSeekInput] = useState<string>('');
  const [keySavedMessage, setKeySavedMessage] = useState<string | null>(null);

  // OpenCode Go States
  const [openCodeKey, setOpenCodeKeyState] = useState<string>(getOpenCodeApiKey());
  const [showOpenCodeKey, setShowOpenCodeKey] = useState<boolean>(false);
  const [openCodeModelId, setOpenCodeModelId] = useState<string>(getActiveOpenCodeModel());
  const [customOpenCodeInput, setCustomOpenCodeInput] = useState<string>('');
  const [openCodeKeySavedMessage, setOpenCodeKeySavedMessage] = useState<string | null>(null);
  const [openCodePresets, setOpenCodePresets] = useState<OpenCodeModelInfo[]>(getOpenCodePresetModels());

  // Groq States
  const [groqKey, setGroqKeyState] = useState<string>(getGroqApiKey());
  const [showGroqKey, setShowGroqKey] = useState<boolean>(false);
  const [groqModelId, setGroqModelId] = useState<string>(getActiveGroqModel());
  const [customGroqInput, setCustomGroqInput] = useState<string>('');
  const [groqKeySavedMessage, setGroqKeySavedMessage] = useState<string | null>(null);
  const [groqPresets, setGroqPresets] = useState<GroqModelInfo[]>(getGroqPresetModels());

  // OpenRouter States
  const [openRouterKey, setOpenRouterKeyState] = useState<string>(getOpenRouterApiKey());
  const [showOpenRouterKey, setShowOpenRouterKey] = useState<boolean>(false);
  const [openRouterModelId, setOpenRouterModelId] = useState<string>(getActiveOpenRouterModel());
  const [customOpenRouterInput, setCustomOpenRouterInput] = useState<string>('');
  const [openRouterKeySavedMessage, setOpenRouterKeySavedMessage] = useState<string | null>(null);
  const [openRouterPresets, setOpenRouterPresets] = useState<OpenRouterModelInfo[]>(getOpenRouterPresetModels());
  const [openRouterSearch, setOpenRouterSearch] = useState<string>('');

  // Test connection state
  const [testing, setTesting] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    latencyMs: number;
    error?: string;
  } | null>(null);

  const deepSeekPresets = getDeepSeekPresetModels();

  // Load models on open
  useEffect(() => {
    if (isOpen) {
      setProviderState(getActiveProvider());
      setGeminiModelId(getActiveGeminiModel());
      setDeepSeekModelId(getActiveDeepSeekModel());
      setOpenCodeModelId(getActiveOpenCodeModel());
      setGroqModelId(getActiveGroqModel());
      setDeepSeekKeyState(getDeepSeekApiKey());
      setOpenCodeKeyState(getOpenCodeApiKey());
      setGroqKeyState(getGroqApiKey());
      setOpenRouterKeyState(getOpenRouterApiKey());
      setOpenRouterModelId(getActiveOpenRouterModel());
      setGeminiKeyState(getGeminiApiKey());
      setTestResult(null);
      loadGeminiModels();
      loadOpenCodeModels();
      loadGroqModels();
      loadOpenRouterModels();
    }
  }, [isOpen]);

  const loadGeminiModels = async () => {
    setGeminiLoading(true);
    try {
      const data = await fetchAvailableModels(getGeminiApiKey() || undefined);
      setGeminiModels(data);
    } catch (err) {
      console.error('Lỗi tải danh sách Gemini models:', err);
    } finally {
      setGeminiLoading(false);
    }
  };

  const loadOpenCodeModels = async () => {
    try {
      const data = await fetchAvailableOpenCodeModels();
      if (data && data.length > 0) {
        setOpenCodePresets(data);
      }
    } catch (err) {
      console.error('Lỗi tải danh sách OpenCode models:', err);
    }
  };

  const loadGroqModels = async () => {
    try {
      const data = await fetchAvailableGroqModels(getGroqApiKey() || undefined);
      if (data && data.length > 0) {
        setGroqPresets(data);
      }
    } catch (err) {
      console.error('Lỗi tải danh sách Groq models:', err);
    }
  };

  const loadOpenRouterModels = async () => {
    try {
      const data = await fetchAvailableOpenRouterModels(getOpenRouterApiKey() || undefined);
      if (data && data.length > 0) {
        setOpenRouterPresets(data);
      }
    } catch (err) {
      console.error('Lỗi tải danh sách OpenRouter models:', err);
    }
  };

  const handleSwitchProvider = (newProvider: AIProvider) => {
    setActiveProvider(newProvider);
    setProviderState(newProvider);
    setTestResult(null);
    let currentModel = getActiveGeminiModel();
    if (newProvider === 'opencode') currentModel = getActiveOpenCodeModel();
    else if (newProvider === 'deepseek') currentModel = getActiveDeepSeekModel();
    else if (newProvider === 'groq') currentModel = getActiveGroqModel();
    else if (newProvider === 'openrouter') currentModel = getActiveOpenRouterModel();
    if (onModelChanged) {
      onModelChanged(currentModel, newProvider);
    }
  };

  // Select Gemini Model
  const handleSelectGeminiModel = (modelId: string) => {
    setActiveGeminiModel(modelId);
    setGeminiModelId(modelId);
    setTestResult(null);
    if (onModelChanged) {
      onModelChanged(modelId, 'gemini');
    }
  };

  // Select DeepSeek Model
  const handleSelectDeepSeekModel = (modelId: string) => {
    setActiveDeepSeekModel(modelId);
    setDeepSeekModelId(modelId);
    setTestResult(null);
    if (onModelChanged) {
      onModelChanged(modelId, 'deepseek');
    }
  };

  // Select OpenCode Model
  const handleSelectOpenCodeModel = (modelId: string) => {
    setActiveOpenCodeModel(modelId);
    setOpenCodeModelId(modelId);
    setTestResult(null);
    if (onModelChanged) {
      onModelChanged(modelId, 'opencode');
    }
  };

  // Select Groq Model
  const handleSelectGroqModel = (modelId: string) => {
    setActiveGroqModel(modelId);
    setGroqModelId(modelId);
    setTestResult(null);
    if (onModelChanged) {
      onModelChanged(modelId, 'groq');
    }
  };

  // Select OpenRouter Model
  const handleSelectOpenRouterModel = (modelId: string) => {
    setActiveOpenRouterModel(modelId);
    setOpenRouterModelId(modelId);
    setTestResult(null);
    if (onModelChanged) {
      onModelChanged(modelId, 'openrouter');
    }
  };

  // Save DeepSeek API Key
  const handleSaveDeepSeekKey = () => {
    setDeepSeekApiKey(deepSeekKey);
    setKeySavedMessage('Đã lưu API Key vào trình duyệt!');
    setTimeout(() => {
      setKeySavedMessage(null);
    }, 3000);
  };

  const handleClearDeepSeekKey = () => {
    setDeepSeekKeyState('');
    setDeepSeekApiKey('');
    setKeySavedMessage('Đã xóa API Key khỏi bộ nhớ.');
    setTimeout(() => {
      setKeySavedMessage(null);
    }, 3000);
  };

  // Save OpenCode API Key
  const handleSaveOpenCodeKey = () => {
    setOpenCodeApiKey(openCodeKey);
    setOpenCodeKeySavedMessage('Đã lưu OpenCode Go API Key!');
    setTimeout(() => {
      setOpenCodeKeySavedMessage(null);
    }, 3000);
  };

  const handleClearOpenCodeKey = () => {
    setOpenCodeKeyState('');
    setOpenCodeApiKey('');
    setOpenCodeKeySavedMessage('Đã xóa API Key khỏi bộ nhớ.');
    setTimeout(() => {
      setOpenCodeKeySavedMessage(null);
    }, 3000);
  };

  // Save Groq API Key
  const handleSaveGroqKey = () => {
    setGroqApiKey(groqKey);
    setGroqKeySavedMessage('Đã lưu Groq API Key!');
    setTimeout(() => {
      setGroqKeySavedMessage(null);
    }, 3000);
    loadGroqModels();
  };

  // Save Gemini API Key
  const handleSaveGeminiKey = () => {
    setGeminiApiKey(geminiKey);
    setGeminiKeySavedMessage('Đã lưu Google Gemini API Key!');
    setTimeout(() => {
      setGeminiKeySavedMessage(null);
    }, 3000);
    loadGeminiModels();
  };

  const handleClearGeminiKey = () => {
    setGeminiKeyState('');
    setGeminiApiKey('');
    setGeminiKeySavedMessage('Đã xóa API Key khỏi bộ nhớ.');
    setTimeout(() => {
      setGeminiKeySavedMessage(null);
    }, 3000);
    loadGeminiModels();
  };

  const handleClearGroqKey = () => {
    setGroqKeyState('');
    setGroqApiKey('');
    setGroqKeySavedMessage('Đã xóa API Key khỏi bộ nhớ.');
    setTimeout(() => {
      setGroqKeySavedMessage(null);
    }, 3000);
  };

  // Save OpenRouter API Key
  const handleSaveOpenRouterKey = () => {
    setOpenRouterApiKey(openRouterKey);
    setOpenRouterKeySavedMessage('Đã lưu OpenRouter API Key!');
    setTimeout(() => {
      setOpenRouterKeySavedMessage(null);
    }, 3000);
    loadOpenRouterModels();
  };

  const handleClearOpenRouterKey = () => {
    setOpenRouterKeyState('');
    setOpenRouterApiKey('');
    setOpenRouterKeySavedMessage('Đã xóa API Key khỏi bộ nhớ.');
    setTimeout(() => {
      setOpenRouterKeySavedMessage(null);
    }, 3000);
  };

  const handleApplyCustomGemini = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customGeminiInput.trim()) return;
    const cleanId = customGeminiInput.trim().replace(/^models\//, '');
    handleSelectGeminiModel(cleanId);
    setCustomGeminiInput('');
  };

  const handleApplyCustomDeepSeek = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDeepSeekInput.trim()) return;
    const cleanId = customDeepSeekInput.trim();
    handleSelectDeepSeekModel(cleanId);
    setCustomDeepSeekInput('');
  };

  const handleApplyCustomOpenCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customOpenCodeInput.trim()) return;
    const cleanId = customOpenCodeInput.trim();
    handleSelectOpenCodeModel(cleanId);
    setCustomOpenCodeInput('');
  };

  const handleApplyCustomGroq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customGroqInput.trim()) return;
    const cleanId = customGroqInput.trim();
    handleSelectGroqModel(cleanId);
    setCustomGroqInput('');
  };

  const handleApplyCustomOpenRouter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customOpenRouterInput.trim()) return;
    const cleanId = customOpenRouterInput.trim();
    handleSelectOpenRouterModel(cleanId);
    setCustomOpenRouterInput('');
  };

  // Test Connection
  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      let targetModel = geminiModelId;
      let targetApiKey: string | undefined = geminiKey;
      if (provider === 'opencode') {
        targetModel = openCodeModelId;
        targetApiKey = openCodeKey;
      } else if (provider === 'deepseek') {
        targetModel = deepSeekModelId;
        targetApiKey = deepSeekKey;
      } else if (provider === 'groq') {
        targetModel = groqModelId;
        targetApiKey = groqKey;
      } else if (provider === 'openrouter') {
        targetModel = openRouterModelId;
        targetApiKey = openRouterKey;
      }
      const res = await testModelConnection(targetModel, provider, targetApiKey);
      setTestResult(res);
    } catch (err: any) {
      setTestResult({
        success: false,
        latencyMs: 0,
        error: err?.message || 'Không thể kết nối'
      });
    } finally {
      setTesting(false);
    }
  };

  // Filter Gemini models
  const filteredGeminiModels = geminiModels.filter((m) => {
    const matchesSearch = 
      m.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.description && m.description.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    if (selectedCategory === 'all') return true;
    if (selectedCategory === 'recommended') return m.category === 'recommended';
    if (selectedCategory === 'flash') return m.category === 'flash' || m.id.includes('flash');
    if (selectedCategory === 'pro') return m.category === 'pro' || m.id.includes('pro');
    if (selectedCategory === 'gemma') return m.category === 'gemma' || m.id.includes('gemma');

    return true;
  });

  const formatTokens = (num?: number) => {
    if (!num) return null;
    if (num >= 1000000) return `${(num / 1000000).toFixed(0)}M tokens`;
    if (num >= 1000) return `${(num / 1000).toFixed(0)}K tokens`;
    return `${num} tokens`;
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div 
        id="model-settings-modal"
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div 
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.2 }}
          className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50 via-white to-indigo-50/40">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-200">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  Cài đặt Nhà cung cấp & Model AI
                </h3>
                <p className="text-xs text-slate-500">
                  Lựa chọn giữa Google Gemini, DeepSeek, Groq, OpenRouter hoặc OpenCode Go với API Key cá nhân
                </p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Provider Switcher Tabs */}
          <div className="px-6 pt-4 pb-2 bg-slate-50 border-b border-slate-200/80">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-1 bg-slate-200/70 rounded-xl">
              <button
                type="button"
                onClick={() => handleSwitchProvider('gemini')}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-2 rounded-lg font-semibold text-xs transition-all duration-200 ${
                  provider === 'gemini'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                <Sparkles className={`w-3.5 h-3.5 ${provider === 'gemini' ? 'text-indigo-600' : 'text-slate-400'}`} />
                <span className="truncate">Gemini</span>
                <span className="hidden sm:inline-block text-[10px] bg-indigo-50 text-indigo-600 font-bold px-1.5 py-0.5 rounded-full border border-indigo-200">
                  Key
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchProvider('deepseek')}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-2 rounded-lg font-semibold text-xs transition-all duration-200 ${
                  provider === 'deepseek'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                <Cpu className={`w-3.5 h-3.5 ${provider === 'deepseek' ? 'text-blue-600' : 'text-slate-400'}`} />
                <span className="truncate">DeepSeek</span>
                <span className="hidden sm:inline-block text-[10px] bg-blue-50 text-blue-600 font-bold px-1.5 py-0.5 rounded-full border border-blue-200">
                  Key
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchProvider('opencode')}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-2 rounded-lg font-semibold text-xs transition-all duration-200 ${
                  provider === 'opencode'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                <Brain className={`w-3.5 h-3.5 ${provider === 'opencode' ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span className="truncate">OpenCode Go</span>
                <span className="hidden sm:inline-block text-[10px] bg-emerald-50 text-emerald-600 font-bold px-1.5 py-0.5 rounded-full border border-emerald-200">
                  Key
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchProvider('groq')}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-2 rounded-lg font-semibold text-xs transition-all duration-200 ${
                  provider === 'groq'
                    ? 'bg-white text-orange-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                <Rocket className={`w-3.5 h-3.5 ${provider === 'groq' ? 'text-orange-600' : 'text-slate-400'}`} />
                <span className="truncate">Groq</span>
                <span className="hidden sm:inline-block text-[10px] bg-orange-50 text-orange-600 font-bold px-1.5 py-0.5 rounded-full border border-orange-200">
                  Key
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchProvider('openrouter')}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-2 rounded-lg font-semibold text-xs transition-all duration-200 ${
                  provider === 'openrouter'
                    ? 'bg-white text-violet-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                <Globe className={`w-3.5 h-3.5 ${provider === 'openrouter' ? 'text-violet-600' : 'text-slate-400'}`} />
                <span className="truncate">OpenRouter</span>
                <span className="hidden sm:inline-block text-[10px] bg-violet-50 text-violet-600 font-bold px-1.5 py-0.5 rounded-full border border-violet-200">
                  Key
                </span>
              </button>
            </div>
          </div>

          {/* Body Content */}
          <div className="p-6 overflow-y-auto space-y-6 flex-1">
            {/* ================= DEEPSEEK SECTION ================= */}
            {provider === 'deepseek' && (
              <div className="space-y-6">
                {/* DeepSeek API Key Config Box */}
                <div className="p-4 sm:p-5 rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50/70 via-white to-sky-50/40 shadow-sm space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 text-blue-900 font-bold text-sm">
                      <Key className="w-4 h-4 text-blue-600" />
                      <span>DeepSeek API Key (Lưu trên trình duyệt)</span>
                    </div>
                    <a
                      href="https://platform.deepseek.com/api_keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium underline"
                    >
                      Lấy API Key DeepSeek
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    Khóa API được lưu cục bộ trong trình duyệt (<code className="px-1 py-0.5 bg-blue-100/70 rounded text-blue-900">localStorage</code>) và chuyển tiếp qua server proxy của app để tránh lỗi CORS.
                  </p>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showApiKey ? 'text' : 'password'}
                        value={deepSeekKey}
                        onChange={(e) => setDeepSeekKeyState(e.target.value)}
                        placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxx"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-xs sm:text-sm font-mono text-slate-800 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey(!showApiKey)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                        title={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
                      >
                        {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveDeepSeekKey}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs sm:text-sm transition-colors shadow-sm"
                      >
                        <Save className="w-4 h-4" />
                        Lưu Key
                      </button>

                      {deepSeekKey && (
                        <button
                          type="button"
                          onClick={handleClearDeepSeekKey}
                          className="p-2.5 rounded-lg border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Xóa API Key khỏi trình duyệt"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {keySavedMessage && (
                    <div className="text-xs text-emerald-700 flex items-center gap-1.5 font-medium bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200 animate-fade-in">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      {keySavedMessage}
                    </div>
                  )}
                </div>

                {/* DeepSeek Model Selection */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-blue-600" />
                      Chọn Model DeepSeek
                    </h4>
                    <span className="text-xs text-slate-500 font-mono">
                      Hiện tại: <strong className="text-blue-700">{deepSeekModelId}</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    {deepSeekPresets.map((preset) => {
                      const isSelected = deepSeekModelId === preset.id;
                      const isRequested = preset.id === 'deepseek-flash';
                      return (
                        <div
                          key={preset.id}
                          onClick={() => handleSelectDeepSeekModel(preset.id)}
                          className={`relative p-4 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'border-blue-500 bg-blue-50/60 ring-2 ring-blue-500/20 shadow-sm'
                              : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                          } ${isRequested ? 'bg-gradient-to-r from-blue-50/40 via-white to-indigo-50/40' : ''}`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-slate-800 text-sm">
                                  {preset.displayName}
                                </span>
                                {isRequested && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-600 text-white shadow-sm">
                                    ⭐ Khuyên dùng
                                  </span>
                                )}
                                {preset.badge && !isRequested && (
                                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                                    {preset.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 mt-1">
                                {preset.description}
                              </p>
                              <div className="mt-2 text-[11px] font-mono text-slate-400">
                                Model ID: <span className="text-slate-600 font-semibold">{preset.id}</span>
                              </div>
                            </div>

                            <div className="pt-1">
                              {isSelected ? (
                                <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-sm">
                                  <Check className="w-3.5 h-3.5" />
                                </div>
                              ) : (
                                <div className="w-6 h-6 rounded-full border border-slate-300" />
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Custom DeepSeek Model */}
                  <form onSubmit={handleApplyCustomDeepSeek} className="mt-4 pt-3 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-700 mb-1.5">
                      Nhập Model ID DeepSeek tùy chỉnh:
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customDeepSeekInput}
                        onChange={(e) => setCustomDeepSeekInput(e.target.value)}
                        placeholder="Ví dụ: deepseek-chat, deepseek-flash..."
                        className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                      />
                      <button
                        type="submit"
                        disabled={!customDeepSeekInput.trim()}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors"
                      >
                        Áp dụng
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ================= GROQ SECTION ================= */}
            {provider === 'groq' && (
              <div className="space-y-6">
                {/* Groq API Key Config Box */}
                <div className="p-4 sm:p-5 rounded-xl border border-orange-200 bg-gradient-to-br from-orange-50/70 via-white to-amber-50/40 shadow-sm space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 text-orange-900 font-bold text-sm">
                      <Key className="w-4 h-4 text-orange-600" />
                      <span>Groq API Key (Lưu trên trình duyệt)</span>
                    </div>
                    <a
                      href="https://console.groq.com/keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-orange-700 hover:text-orange-900 font-medium underline"
                    >
                      Lấy API Key Groq
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    Khóa API được lưu cục bộ trong trình duyệt (<code className="px-1 py-0.5 bg-orange-100/70 rounded text-orange-900">localStorage</code>) và chuyển tiếp qua server proxy của app để tránh lỗi CORS.
                    Groq có gói free generous và tốc độ phản hồi rất nhanh. Bạn cũng có thể đặt <code className="px-1 py-0.5 bg-orange-100/70 rounded text-orange-900">GROQ_API_KEY</code> trong <code className="px-1 py-0.5 bg-orange-100/70 rounded text-orange-900">.env.local</code> thay thế.
                  </p>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showGroqKey ? 'text' : 'password'}
                        value={groqKey}
                        onChange={(e) => setGroqKeyState(e.target.value)}
                        placeholder="gsk_xxxxxxxxxxxxxxxxxxxxxxxx"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-xs sm:text-sm font-mono text-slate-800 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGroqKey(!showGroqKey)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                        title={showGroqKey ? 'Ẩn API Key' : 'Hiện API Key'}
                      >
                        {showGroqKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveGroqKey}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-medium text-xs sm:text-sm transition-colors shadow-sm"
                      >
                        <Save className="w-4 h-4" />
                        Lưu Key
                      </button>

                      {groqKey && (
                        <button
                          type="button"
                          onClick={handleClearGroqKey}
                          className="p-2.5 rounded-lg border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Xóa API Key khỏi trình duyệt"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={loadGroqModels}
                        className="p-2.5 rounded-lg border border-slate-200 text-slate-500 hover:text-orange-600 hover:bg-orange-50 transition-colors"
                        title="Làm mới danh sách model Groq"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {groqKeySavedMessage && (
                    <div className="text-xs text-emerald-700 flex items-center gap-1.5 font-medium bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200 animate-fade-in">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      {groqKeySavedMessage}
                    </div>
                  )}
                </div>

                {/* Groq Model Selection */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <Rocket className="w-4 h-4 text-orange-600" />
                      Chọn Model Groq
                    </h4>
                    <span className="text-xs text-slate-500 font-mono">
                      Hiện tại: <strong className="text-orange-700">{groqModelId}</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    {groqPresets.map((preset) => {
                      const isSelected = groqModelId === preset.id;
                      const isRecommended = preset.id === DEFAULT_GROQ_MODEL;
                      return (
                        <div
                          key={preset.id}
                          onClick={() => handleSelectGroqModel(preset.id)}
                          className={`relative p-4 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'border-orange-500 bg-orange-50/60 ring-2 ring-orange-500/20 shadow-sm'
                              : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                          } ${isRecommended ? 'bg-gradient-to-r from-orange-50/40 via-white to-amber-50/40' : ''}`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-slate-800 text-sm">
                                  {preset.displayName}
                                </span>
                                {isRecommended && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-600 text-white shadow-sm">
                                    ⭐ Khuyên dùng
                                  </span>
                                )}
                                {preset.badge && !isRecommended && (
                                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                                    {preset.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 mt-1">
                                {preset.description}
                              </p>
                              <div className="mt-2 text-[11px] font-mono text-slate-400">
                                Model ID: <span className="text-slate-600 font-semibold">{preset.id}</span>
                              </div>
                            </div>

                            <div className="pt-1">
                              {isSelected ? (
                                <div className="w-6 h-6 rounded-full bg-orange-600 text-white flex items-center justify-center shadow-sm">
                                  <Check className="w-3.5 h-3.5" />
                                </div>
                              ) : (
                                <div className="w-6 h-6 rounded-full border border-slate-300" />
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Custom Groq Model */}
                  <form onSubmit={handleApplyCustomGroq} className="mt-4 pt-3 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-700 mb-1.5">
                      Nhập Model ID Groq tùy chỉnh:
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customGroqInput}
                        onChange={(e) => setCustomGroqInput(e.target.value)}
                        placeholder="Ví dụ: llama-3.3-70b-versatile..."
                        className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono"
                      />
                      <button
                        type="submit"
                        disabled={!customGroqInput.trim()}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors"
                      >
                        Áp dụng
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ================= OPENROUTER SECTION ================= */}
            {provider === 'openrouter' && (
              <div className="space-y-6">
                {/* OpenRouter API Key Config Box */}
                <div className="p-4 sm:p-5 rounded-xl border border-violet-200 bg-gradient-to-br from-violet-50/70 via-white to-purple-50/40 shadow-sm space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 text-violet-900 font-bold text-sm">
                      <Key className="w-4 h-4 text-violet-600" />
                      <span>OpenRouter API Key (Lưu trên trình duyệt)</span>
                    </div>
                    <a
                      href="https://openrouter.ai/keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-violet-700 hover:text-violet-900 font-medium underline"
                    >
                      Lấy API Key OpenRouter
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    Khóa API được lưu cục bộ trong trình duyệt (<code className="px-1 py-0.5 bg-violet-100/70 rounded text-violet-900">localStorage</code>) và chuyển tiếp qua server proxy của app để tránh lỗi CORS.
                    OpenRouter gộp hàng trăm model (OpenAI, Anthropic, Google, DeepSeek, Llama...) trong một API, có nhiều model miễn phí. Bạn cũng có thể đặt <code className="px-1 py-0.5 bg-violet-100/70 rounded text-violet-900">OPENROUTER_API_KEY</code> trong <code className="px-1 py-0.5 bg-violet-100/70 rounded text-violet-900">.env.local</code> thay thế.
                  </p>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showOpenRouterKey ? 'text' : 'password'}
                        value={openRouterKey}
                        onChange={(e) => setOpenRouterKeyState(e.target.value)}
                        placeholder="sk-or-v1-xxxxxxxxxxxxxxxxxxxxxxxx"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent text-xs sm:text-sm font-mono text-slate-800 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOpenRouterKey(!showOpenRouterKey)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                        title={showOpenRouterKey ? 'Ẩn API Key' : 'Hiện API Key'}
                      >
                        {showOpenRouterKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveOpenRouterKey}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-medium text-xs sm:text-sm transition-colors shadow-sm"
                      >
                        <Save className="w-4 h-4" />
                        Lưu Key
                      </button>

                      {openRouterKey && (
                        <button
                          type="button"
                          onClick={handleClearOpenRouterKey}
                          className="p-2.5 rounded-lg border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Xóa API Key khỏi trình duyệt"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={loadOpenRouterModels}
                        className="p-2.5 rounded-lg border border-slate-200 text-slate-500 hover:text-violet-600 hover:bg-violet-50 transition-colors"
                        title="Làm mới danh sách model OpenRouter"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {openRouterKeySavedMessage && (
                    <div className="text-xs text-emerald-700 flex items-center gap-1.5 font-medium bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200 animate-fade-in">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      {openRouterKeySavedMessage}
                    </div>
                  )}
                </div>

                {/* OpenRouter Model Selection */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <Globe className="w-4 h-4 text-violet-600" />
                      Chọn Model OpenRouter
                    </h4>
                    <span className="text-xs text-slate-500 font-mono max-w-full truncate">
                      Hiện tại: <strong className="text-violet-700">{openRouterModelId}</strong>
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={openRouterSearch}
                      onChange={(e) => setOpenRouterSearch(e.target.value)}
                      placeholder="Tìm model OpenRouter (ví dụ: gemini, claude, deepseek, free)..."
                      className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 max-h-[420px] overflow-y-auto pr-1">
                    {openRouterPresets
                      .filter((preset) => {
                        const q = openRouterSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          preset.id.toLowerCase().includes(q) ||
                          preset.displayName.toLowerCase().includes(q) ||
                          (preset.description || '').toLowerCase().includes(q)
                        );
                      })
                      .map((preset) => {
                        const isSelected = openRouterModelId === preset.id;
                        const isRecommended = preset.id === DEFAULT_OPENROUTER_MODEL;
                        return (
                          <div
                            key={preset.id}
                            onClick={() => handleSelectOpenRouterModel(preset.id)}
                            className={`relative p-4 rounded-xl border transition-all cursor-pointer ${
                              isSelected
                                ? 'border-violet-500 bg-violet-50/60 ring-2 ring-violet-500/20 shadow-sm'
                                : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                            } ${isRecommended ? 'bg-gradient-to-r from-violet-50/40 via-white to-purple-50/40' : ''}`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-slate-800 text-sm">
                                    {preset.displayName}
                                  </span>
                                  {isRecommended && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-600 text-white shadow-sm">
                                      ⭐ Khuyên dùng
                                    </span>
                                  )}
                                  {preset.badge && !isRecommended && (
                                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                                      {preset.badge}
                                    </span>
                                  )}
                                </div>
                                {preset.description && (
                                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                                    {preset.description}
                                  </p>
                                )}
                                <div className="mt-2 text-[11px] font-mono text-slate-400 truncate">
                                  Model ID: <span className="text-slate-600 font-semibold">{preset.id}</span>
                                </div>
                              </div>

                              <div className="pt-1">
                                {isSelected ? (
                                  <div className="w-6 h-6 rounded-full bg-violet-600 text-white flex items-center justify-center shadow-sm">
                                    <Check className="w-3.5 h-3.5" />
                                  </div>
                                ) : (
                                  <div className="w-6 h-6 rounded-full border border-slate-300" />
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>

                  {/* Custom OpenRouter Model */}
                  <form onSubmit={handleApplyCustomOpenRouter} className="mt-4 pt-3 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-700 mb-1.5">
                      Nhập Model ID OpenRouter tùy chỉnh:
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customOpenRouterInput}
                        onChange={(e) => setCustomOpenRouterInput(e.target.value)}
                        placeholder="Ví dụ: google/gemini-2.5-flash, anthropic/claude-3.5-sonnet..."
                        className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 font-mono"
                      />
                      <button
                        type="submit"
                        disabled={!customOpenRouterInput.trim()}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors"
                      >
                        Áp dụng
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ================= OPENCODE GO SECTION ================= */}
            {provider === 'opencode' && (
              <div className="space-y-6">
                {/* OpenCode Go API Key Config Box */}
                <div className="p-4 sm:p-5 rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/40 shadow-sm space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                      <Key className="w-4 h-4 text-emerald-600" />
                      <span>OpenCode Go API Key (Lưu trên trình duyệt)</span>
                    </div>
                    <a
                      href="https://opencode.ai"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-900 font-medium underline"
                    >
                      Trang chủ OpenCode.ai
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    Khóa API được lưu trong <code className="px-1 py-0.5 bg-emerald-100/70 rounded text-emerald-900">localStorage</code> và chuyển tiếp bảo mật qua server backend để kết nối đến cụm inference của OpenCode Go (hỗ trợ DeepSeek, Kimi, GLM, MiniMax, Grok).
                  </p>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showOpenCodeKey ? 'text' : 'password'}
                        value={openCodeKey}
                        onChange={(e) => setOpenCodeKeyState(e.target.value)}
                        placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxx"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-xs sm:text-sm font-mono text-slate-800 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOpenCodeKey(!showOpenCodeKey)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                        title={showOpenCodeKey ? 'Ẩn API Key' : 'Hiện API Key'}
                      >
                        {showOpenCodeKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveOpenCodeKey}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs sm:text-sm transition-colors shadow-sm"
                      >
                        <Save className="w-4 h-4" />
                        Lưu Key
                      </button>

                      {openCodeKey && (
                        <button
                          type="button"
                          onClick={handleClearOpenCodeKey}
                          className="p-2.5 rounded-lg border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Xóa API Key khỏi trình duyệt"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {openCodeKeySavedMessage && (
                    <div className="text-xs text-emerald-700 flex items-center gap-1.5 font-medium bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200 animate-fade-in">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      {openCodeKeySavedMessage}
                    </div>
                  )}
                </div>

                {/* OpenCode Go Model Selection */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <Brain className="w-4 h-4 text-emerald-600" />
                      Chọn Model OpenCode Go
                    </h4>
                    <span className="text-xs text-slate-500 font-mono">
                      Hiện tại: <strong className="text-emerald-700">{openCodeModelId}</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    {openCodePresets.map((preset) => {
                      const isSelected = openCodeModelId === preset.id;
                      const isRecommended = preset.id === 'deepseek-v4.1-flash';
                      return (
                        <div
                          key={preset.id}
                          onClick={() => handleSelectOpenCodeModel(preset.id)}
                          className={`relative p-4 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20 shadow-sm'
                              : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                          } ${isRecommended ? 'bg-gradient-to-r from-emerald-50/40 via-white to-teal-50/40' : ''}`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-slate-800 text-sm">
                                  {preset.displayName}
                                </span>
                                {isRecommended && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white shadow-sm">
                                    ⭐ Mặc định OpenCode
                                  </span>
                                )}
                                {preset.badge && !isRecommended && (
                                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                                    {preset.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 mt-1">
                                {preset.description}
                              </p>
                              <div className="mt-2 text-[11px] font-mono text-slate-400">
                                Model ID: <span className="text-slate-600 font-semibold">{preset.id}</span>
                              </div>
                            </div>

                            <div className="pt-1">
                              {isSelected ? (
                                <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                                  <Check className="w-3.5 h-3.5" />
                                </div>
                              ) : (
                                <div className="w-6 h-6 rounded-full border border-slate-300" />
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Custom OpenCode Model */}
                  <form onSubmit={handleApplyCustomOpenCode} className="mt-4 pt-3 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-700 mb-1.5">
                      Nhập Model ID tùy chỉnh của OpenCode Go:
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customOpenCodeInput}
                        onChange={(e) => setCustomOpenCodeInput(e.target.value)}
                        placeholder="Ví dụ: deepseek-v4.1-flash, kimi-k3, grok-4.7..."
                        className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                      />
                      <button
                        type="submit"
                        disabled={!customOpenCodeInput.trim()}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors"
                      >
                        Áp dụng
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ================= GEMINI SECTION ================= */}
            {provider === 'gemini' && (
              <div className="space-y-6">
                {/* Gemini API Key Config Box */}
                <div className="p-4 sm:p-5 rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-purple-50/40 shadow-sm space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 text-indigo-900 font-bold text-sm">
                      <Key className="w-4 h-4 text-indigo-600" />
                      <span>Google Gemini API Key (Lưu trên trình duyệt)</span>
                    </div>
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-indigo-700 hover:text-indigo-900 font-medium underline"
                    >
                      Lấy API Key Google AI Studio
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    Khóa API được lưu cục bộ trong trình duyệt (<code className="px-1 py-0.5 bg-indigo-100/70 rounded text-indigo-900">localStorage</code>) và gửi kèm mỗi yêu cầu qua header <code className="px-1 py-0.5 bg-indigo-100/70 rounded text-indigo-900">x-gemini-api-key</code> để server dùng thay cho khóa cấu hình sẵn. Nếu để trống, app sẽ dùng <code className="px-1 py-0.5 bg-indigo-100/70 rounded text-indigo-900">GEMINI_API_KEY</code> trong <code className="px-1 py-0.5 bg-indigo-100/70 rounded text-indigo-900">.env.local</code> (nếu có).
                  </p>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showGeminiKey ? 'text' : 'password'}
                        value={geminiKey}
                        onChange={(e) => setGeminiKeyState(e.target.value)}
                        placeholder="AIzaSyxxxxxxxxxxxxxxxxxxxxxxxx"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-xs sm:text-sm font-mono text-slate-800 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGeminiKey(!showGeminiKey)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                        title={showGeminiKey ? 'Ẩn API Key' : 'Hiện API Key'}
                      >
                        {showGeminiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveGeminiKey}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs sm:text-sm transition-colors shadow-sm"
                      >
                        <Save className="w-4 h-4" />
                        Lưu Key
                      </button>

                      {geminiKey && (
                        <button
                          type="button"
                          onClick={handleClearGeminiKey}
                          className="p-2.5 rounded-lg border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Xóa API Key khỏi trình duyệt"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={loadGeminiModels}
                        className="p-2.5 rounded-lg border border-slate-200 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                        title="Làm mới danh sách model Gemini"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {geminiKeySavedMessage && (
                    <div className="text-xs text-emerald-700 flex items-center gap-1.5 font-medium bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200 animate-fade-in">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      {geminiKeySavedMessage}
                    </div>
                  )}
                </div>

                {/* Active Model Summary Card */}
                <div className="p-4 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50/70 via-white to-purple-50/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-indigo-100 text-indigo-700">
                      <Zap className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wide">
                          Model Gemini đang dùng:
                        </span>
                        <span className="text-xs bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full font-mono font-bold">
                          {geminiModelId}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Dùng API Key bạn nhập bên dưới, hoặc GEMINI_API_KEY cấu hình trên server.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectGeminiModel(DEFAULT_GEMINI_MODEL)}
                    className="text-xs font-medium text-slate-600 hover:text-indigo-600 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-indigo-200 shadow-2xs transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Đặt lại mặc định ({DEFAULT_GEMINI_MODEL})
                  </button>
                </div>

                {/* Search & Categories */}
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Tìm kiếm model Gemini..."
                        className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                      />
                      {searchQuery && (
                        <button
                          onClick={() => setSearchQuery('')}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={loadGeminiModels}
                      disabled={geminiLoading}
                      className="px-3.5 py-2 text-xs rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                      title="Làm mới danh sách"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${geminiLoading ? 'animate-spin text-indigo-600' : ''}`} />
                      <span className="hidden sm:inline">Quét lại</span>
                    </button>
                  </div>

                  {/* Category Pills */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
                    {[
                      { id: 'all', label: 'Tất cả' },
                      { id: 'recommended', label: '⭐ Khuyên dùng' },
                      { id: 'flash', label: '⚡ Flash (Tốc độ cao)' },
                      { id: 'pro', label: '🧠 Pro (Suy luận sâu)' },
                      { id: 'gemma', label: '🔬 Gemma' }
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`px-3 py-1 rounded-full font-medium transition-colors whitespace-nowrap ${
                          selectedCategory === cat.id
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Gemini Model List */}
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {geminiLoading ? (
                    <div className="py-12 text-center text-slate-400 space-y-2">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-600" />
                      <p className="text-xs font-medium">Đang quét danh sách model khả dụng...</p>
                    </div>
                  ) : filteredGeminiModels.length === 0 ? (
                    <div className="py-10 text-center text-slate-400">
                      <AlertCircle className="w-6 h-6 mx-auto mb-1 text-slate-400" />
                      <p className="text-xs">Không tìm thấy model phù hợp.</p>
                    </div>
                  ) : (
                    filteredGeminiModels.map((m) => {
                      const isSelected = geminiModelId === m.id;
                      return (
                        <div
                          key={m.id}
                          onClick={() => handleSelectGeminiModel(m.id)}
                          className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                            isSelected
                              ? 'border-indigo-500 bg-indigo-50/50 ring-1 ring-indigo-500'
                              : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-slate-800 text-xs sm:text-sm">
                                {m.displayName}
                              </span>
                              {m.category === 'recommended' && (
                                <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-200 font-bold px-1.5 py-0.2 rounded">
                                  Khuyên dùng
                                </span>
                              )}
                              {m.thinking && (
                                <span className="text-[10px] bg-purple-50 text-purple-700 border border-purple-200 font-medium px-1.5 py-0.2 rounded flex items-center gap-1">
                                  <Brain className="w-2.5 h-2.5" />
                                  Thinking
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                              {m.id}
                            </div>
                            {m.description && (
                              <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                                {m.description}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-3 flex-shrink-0">
                            {m.inputTokenLimit && (
                              <span className="text-[11px] text-slate-400 hidden sm:inline">
                                {formatTokens(m.inputTokenLimit)}
                              </span>
                            )}
                            <div className={`w-5 h-5 rounded-full flex items-center justify-center ${
                              isSelected ? 'bg-indigo-600 text-white' : 'border border-slate-300'
                            }`}>
                              {isSelected && <Check className="w-3 h-3" />}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Custom Gemini input */}
                <form onSubmit={handleApplyCustomGemini} className="pt-2 border-t border-slate-100 flex gap-2">
                  <input
                    type="text"
                    value={customGeminiInput}
                    onChange={(e) => setCustomGeminiInput(e.target.value)}
                    placeholder="Nhập custom Gemini model ID..."
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 font-mono"
                  />
                  <button
                    type="submit"
                    disabled={!customGeminiInput.trim()}
                    className="px-3 py-1.5 bg-slate-800 text-white text-xs font-medium rounded-lg disabled:opacity-50"
                  >
                    Chọn
                  </button>
                </form>
              </div>
            )}

            {/* Test Connection Footer Bar */}
            <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/50 p-4 rounded-xl">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testing || (provider === 'opencode' && !openCodeKey.trim()) || (provider === 'deepseek' && !deepSeekKey.trim()) || (provider === 'groq' && !groqKey.trim()) || (provider === 'openrouter' && !openRouterKey.trim())}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all shadow-xs disabled:opacity-50 ${
                    provider === 'opencode'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : provider === 'deepseek'
                      ? 'bg-blue-600 hover:bg-blue-700 text-white'
                      : provider === 'groq'
                      ? 'bg-orange-600 hover:bg-orange-700 text-white'
                      : provider === 'openrouter'
                      ? 'bg-violet-600 hover:bg-violet-700 text-white'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                  }`}
                >
                  <Activity className={`w-3.5 h-3.5 ${testing ? 'animate-pulse' : ''}`} />
                  {testing ? 'Đang gửi test ping...' : 'Kiểm tra kết nối (Live Ping)'}
                </button>

                {provider === 'opencode' && !openCodeKey.trim() && (
                  <span className="text-xs text-amber-600 font-medium">
                    (Cần nhập OpenCode API Key trước khi test)
                  </span>
                )}

                {provider === 'deepseek' && !deepSeekKey.trim() && (
                  <span className="text-xs text-amber-600 font-medium">
                    (Cần nhập DeepSeek API Key trước khi test)
                  </span>
                )}

                {provider === 'groq' && !groqKey.trim() && (
                  <span className="text-xs text-amber-600 font-medium">
                    (Cần nhập Groq API Key trước khi test)
                  </span>
                )}

                {provider === 'openrouter' && !openRouterKey.trim() && (
                  <span className="text-xs text-amber-600 font-medium">
                    (Cần nhập OpenRouter API Key trước khi test)
                  </span>
                )}

                {provider === 'gemini' && !geminiKey.trim() && (
                  <span className="text-xs text-slate-500 font-medium">
                    (Chưa nhập key — sẽ dùng GEMINI_API_KEY trên server nếu có)
                  </span>
                )}
              </div>

              {testResult && (
                <div className="text-xs flex items-center gap-1.5">
                  {testResult.success ? (
                    <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Kết nối thành công! Độ trễ: <strong>{testResult.latencyMs}ms</strong>
                    </span>
                  ) : (
                    <span className="text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded-lg flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                      {testResult.error || 'Lỗi kết nối'}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Modal Bottom Controls */}
          <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
            <div className="text-xs text-slate-500">
              Đang chọn: <strong className="text-slate-800 capitalize">{provider === 'opencode' ? 'OpenCode Go' : provider === 'groq' ? 'Groq' : provider === 'openrouter' ? 'OpenRouter' : provider}</strong> (
              <span className="font-mono text-indigo-700 font-semibold">
                {provider === 'opencode' ? openCodeModelId : provider === 'deepseek' ? deepSeekModelId : provider === 'groq' ? groqModelId : provider === 'openrouter' ? openRouterModelId : geminiModelId}
              </span>)
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors shadow-sm"
            >
              Hoàn tất
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default ModelSettingsModal;
