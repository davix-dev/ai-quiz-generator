import React, { useEffect, useRef, useState } from 'react';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { getTopicProgress, getIncorrectQuestions, clearKnowledgeMapData, mergeTopics, exportKnowledgeData, importKnowledgeData } from '../services/localStoreService';
import { analyzeAndMergeTopics } from '../services/geminiService';
import { TopicProgress, IncorrectQuestion } from '../types';
import { Loader2, AlertCircle, BookOpen, Target, Brain, Trash2, PlayCircle, Sparkles, Download, Upload } from 'lucide-react';
import MarkdownRenderer from './MarkdownRenderer';
import { MathVisualizer } from './MathVisualizer';

interface Props {
  onStartReview: (topic: string, questions: IncorrectQuestion[]) => void;
}

const KnowledgeMap: React.FC<Props> = ({ onStartReview }) => {
  const [progress, setProgress] = useState<TopicProgress[]>([]);
  const [incorrectQs, setIncorrectQs] = useState<IncorrectQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [reviewCount, setReviewCount] = useState<number>(5);
  const [confirmModal, setConfirmModal] = useState<{ show: boolean, type: 'topic' | 'all' }>({ show: false, type: 'all' });
  const [isMerging, setIsMerging] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  const refreshData = async () => {
    const p = await getTopicProgress();
    const iq = await getIncorrectQuestions();
    setProgress(p);
    setIncorrectQs(iq);
  };

  const handleExport = () => {
    const blob = new Blob([exportKnowledgeData()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ai-quiz-knowledge-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const result = importKnowledgeData(await file.text());
      await refreshData();
      setSelectedTopic(null);
      alert(`Đã nhập ${result.progress} chủ đề và ${result.questions} câu sai.`);
    } catch (error) {
      console.error('Import knowledge data error:', error);
      alert('File JSON không hợp lệ hoặc không đúng định dạng dữ liệu Bản đồ tri thức.');
    } finally {
      event.target.value = '';
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const p = await getTopicProgress();
        const iq = await getIncorrectQuestions();
        setProgress(p);
        setIncorrectQs(iq);
      } catch (error) {
        console.error("Error fetching knowledge map data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleClearData = () => {
    setConfirmModal({ show: true, type: 'topic' });
  };

  const handleResetAll = () => {
    setConfirmModal({ show: true, type: 'all' });
  };

  const handleMergeTopics = async () => {
    if (progress.length < 2) return;
    
    setIsMerging(true);
    try {
      const topicNames = progress.map(p => p.topic);
      const mapping = await analyzeAndMergeTopics(topicNames);
      
      // Check if there's actually anything to merge
      const hasChanges = Object.entries(mapping).some(([k, v]) => k !== v);
      
      if (hasChanges) {
        await mergeTopics(mapping);
        // Refresh data
        const p = await getTopicProgress();
        const iq = await getIncorrectQuestions();
        setProgress(p);
        setIncorrectQs(iq);
        setSelectedTopic(null);
        alert("Đã dọn dẹp và gộp các chủ đề tương tự thành công!");
      } else {
        alert("Các chủ đề của bạn đã được tối ưu, không cần gộp thêm.");
      }
    } catch (error) {
      console.error("Error merging topics:", error);
      alert("Đã có lỗi xảy ra khi dọn dẹp chủ đề.");
    } finally {
      setIsMerging(false);
    }
  };

  const executeClear = async () => {
    setLoading(true);
    setConfirmModal({ ...confirmModal, show: false });
    try {
      const isTopic = confirmModal.type === 'topic';
      await clearKnowledgeMapData(isTopic ? (selectedTopic || undefined) : undefined);
      const p = await getTopicProgress();
      const iq = await getIncorrectQuestions();
      setProgress(p);
      setIncorrectQs(iq);
      if (isTopic && selectedTopic && !p.find(x => x.topic === selectedTopic)) {
        setSelectedTopic(null);
      }
    } catch (error) {
      console.error("Error clearing data:", error);
      alert("Đã có lỗi xảy ra khi xóa dữ liệu.");
    } finally {
      setLoading(false);
    }
  };

  const handleStartReview = () => {
    if (!selectedTopic) {
      alert("Vui lòng chọn một chủ đề cụ thể để ôn tập!");
      return;
    }
    const selectedNormalized = selectedTopic.trim().toLowerCase();
    const topicQs = incorrectQs.filter(q => 
      (q.normalizedTopic && q.normalizedTopic === selectedNormalized) || 
      q.topic === selectedTopic
    );
    if (topicQs.length === 0) {
      alert("Không có câu sai nào trong chủ đề này để ôn tập!");
      return;
    }
    const shuffled = [...topicQs].sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, reviewCount);
    onStartReview(selectedTopic, selected);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin text-indigo-600 w-8 h-8" />
        <span className="ml-3 text-indigo-600 font-medium">Đang tải Bản đồ tri thức...</span>
      </div>
    );
  }

  if (progress.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
        <Brain className="w-16 h-16 text-slate-300 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-slate-700 mb-2">Chưa có dữ liệu</h3>
        <p className="text-slate-500">Hãy làm một vài bài Quiz để hệ thống xây dựng Bản đồ tri thức cho bạn nhé!</p>
        <div className="mt-5 flex justify-center">
          <button
            onClick={() => importInputRef.current?.click()}
            className="flex items-center gap-1 px-4 py-2 text-sm text-sky-600 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors border border-sky-200"
          >
            <Upload size={16} />
            Nhập dữ liệu từ JSON
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportFile}
          />
        </div>
      </div>
    );
  }

  const chartData = progress.map(p => ({
    subject: p.topic,
    A: Math.max(0, p.masteryScore),
    fullMark: 100,
  }));

  const filteredQs = selectedTopic 
    ? (function() {
        const selectedNormalized = selectedTopic.trim().toLowerCase();
        return incorrectQs.filter(q => 
          (q.normalizedTopic && q.normalizedTopic === selectedNormalized) || 
          q.topic === selectedTopic
        );
      })()
    : incorrectQs;

  return (
    <div className="space-y-8">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Target className="text-indigo-600" />
            Bản đồ Tri thức
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              className="flex items-center gap-1 px-3 py-2 text-sm text-emerald-600 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors border border-emerald-200"
              title="Xuất dữ liệu Bản đồ tri thức ra file JSON để backup"
            >
              <Download size={16} />
              <span className="hidden sm:inline">Xuất JSON</span>
            </button>
            <button
              onClick={() => importInputRef.current?.click()}
              className="flex items-center gap-1 px-3 py-2 text-sm text-sky-600 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors border border-sky-200"
              title="Nhập dữ liệu Bản đồ tri thức từ file JSON"
            >
              <Upload size={16} />
              <span className="hidden sm:inline">Nhập JSON</span>
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFile}
            />
            <button
              onClick={handleMergeTopics}
              disabled={isMerging || progress.length < 2}
              className="flex items-center gap-1 px-3 py-2 text-sm text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors border border-indigo-200 disabled:opacity-50"
              title="Sử dụng AI để gộp các chủ đề tương tự nhau"
            >
              {isMerging ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              <span className="hidden sm:inline">Dọn dẹp & Gộp chủ đề</span>
            </button>
            <button 
              onClick={handleResetAll}
              className="flex items-center gap-1 px-3 py-2 text-sm text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors border border-rose-200"
            >
              <Trash2 size={16} />
              <span className="hidden sm:inline">Reset toàn bộ</span>
            </button>
          </div>
        </div>
        <div className="h-[400px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="80%" data={chartData}>
              <PolarGrid />
              <PolarAngleAxis dataKey="subject" />
              <PolarRadiusAxis angle={30} domain={[0, 'auto']} />
              <Radar name="Độ thông thạo" dataKey="A" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.6} />
              <Tooltip />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <AlertCircle className="text-rose-500" />
            Ngân hàng câu sai
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <select 
              className="bg-slate-50 border border-slate-200 text-slate-700 rounded-lg px-4 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
              value={selectedTopic || ''}
              onChange={(e) => setSelectedTopic(e.target.value || null)}
            >
              <option value="">Tất cả chủ đề</option>
              {progress.map(p => (
                <option key={p.topic} value={p.topic}>{p.topic}</option>
              ))}
            </select>
            <button 
              onClick={handleClearData}
              className="flex items-center gap-1 px-3 py-2 text-sm text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors border border-rose-200"
              title="Xóa dữ liệu"
            >
              <Trash2 size={16} />
              <span className="hidden sm:inline">Xóa dữ liệu</span>
            </button>
          </div>
        </div>

        {selectedTopic && filteredQs.length > 0 && (
          <div className="mb-8 p-5 bg-indigo-50 border border-indigo-100 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-indigo-900 flex items-center gap-2">
                <PlayCircle className="text-indigo-600" />
                Ôn tập chủ đề này
              </h3>
              <p className="text-sm text-indigo-700 mt-1">Tạo bài trắc nghiệm từ các câu bạn đã làm sai.</p>
            </div>
            <div className="flex items-center gap-3">
              <select 
                className="bg-white border border-indigo-200 text-indigo-900 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                value={reviewCount}
                onChange={(e) => setReviewCount(Number(e.target.value))}
              >
                <option value={5}>5 câu</option>
                <option value={10}>10 câu</option>
                <option value={20}>20 câu</option>
              </select>
              <button 
                onClick={handleStartReview}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium transition-colors text-sm whitespace-nowrap"
              >
                Bắt đầu ôn tập
              </button>
            </div>
          </div>
        )}

        {filteredQs.length === 0 ? (
          <p className="text-slate-500 text-center py-8">Tuyệt vời! Bạn không có câu sai nào trong chủ đề này.</p>
        ) : (
          <div className="space-y-6">
            {filteredQs.map((q, idx) => (
              <div key={q.id || idx} className="border border-rose-100 bg-rose-50/30 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-3">
                  <span className="bg-rose-100 text-rose-700 text-xs font-bold px-2 py-1 rounded uppercase tracking-wider">
                    {q.topic}
                  </span>
                  <span className="text-slate-400 text-sm">
                    {new Date(q.timestamp).toLocaleDateString('vi-VN')}
                  </span>
                </div>
                <div className="font-medium text-slate-800 mb-4 text-lg">
                  <MarkdownRenderer content={q.question} />
                </div>
                {q.hasMathGraph && q.mathGraphConfig && (
                   <div className="mb-4">
                     <MathVisualizer config={q.mathGraphConfig as any} />
                   </div>
                )}
                <div className="space-y-2 mb-4">
                  {q.type === 'true_false' && q.trueFalseQueries ? (
                    <div className="space-y-4">
                      {q.trueFalseQueries.map((query, tfIdx) => {
                        const userAns = q.userTrueFalseAnswers?.[tfIdx];
                        const isCorrect = userAns === query.isTrue;
                        return (
                          <div key={tfIdx} className={`p-4 rounded-lg border text-sm ${isCorrect ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}`}>
                            <div className="flex items-start gap-2 mb-2">
                              <span className="font-bold opacity-70 mt-0.5">{String.fromCharCode(97 + tfIdx)}.</span>
                              <div className={isCorrect ? 'text-emerald-800' : 'text-rose-800'}>
                                <MarkdownRenderer content={query.content} />
                              </div>
                            </div>
                            <div className="flex gap-4 items-center">
                              <span className={`px-2 py-1 rounded font-medium ${isCorrect ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700 line-through'}`}>
                                KH chọn: {userAns === true ? 'Đ' : userAns === false ? 'S' : 'Bỏ trống'}
                              </span>
                              <span className="px-2 py-1 bg-white border border-slate-200 rounded font-bold text-slate-700">
                                Đáp án: {query.isTrue ? 'Đ' : 'S'}
                              </span>
                            </div>
                            {!isCorrect && (
                              <p className="mt-2 text-xs text-rose-600 bg-white p-2 rounded">
                                {query.explanation}
                              </p>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  ) : q.type === 'short_answer' ? (
                     <div className="space-y-3">
                        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-sm line-through opacity-70">
                          Bạn đã trả lời: <strong>{q.userTextAnswer || 'Chưa có câu trả lời'}</strong>
                        </div>
                        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-sm font-medium">
                          Đáp án đúng: <strong>{q.correctTextAnswer || 'N/A'}</strong>
                        </div>
                     </div>
                  ) : (
                    q.options && q.options.map((opt, oIdx) => (
                      <div 
                        key={oIdx} 
                        className={`p-3 rounded-lg text-sm border ${
                          oIdx === q.correctAnswerIndex 
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-medium'
                            : oIdx === q.userAnswerIndex
                              ? 'bg-rose-50 border-rose-200 text-rose-800 line-through opacity-70'
                              : 'bg-white border-slate-100 text-slate-500'
                        }`}
                      >
                        <MarkdownRenderer content={opt} />
                      </div>
                    ))
                  )}
                </div>
                <div className="bg-white p-4 rounded-lg border border-slate-100 text-sm text-slate-600">
                  <p className="font-bold text-slate-800 mb-1 flex items-center gap-1">
                    <BookOpen size={16} className="text-indigo-500" /> Giải thích:
                  </p>
                  <MarkdownRenderer content={q.explanation} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      {confirmModal.show && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[9999] p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-xl font-bold text-slate-800 mb-4">Xác nhận xóa dữ liệu</h3>
            <p className="text-slate-600 mb-6 font-medium">
              {confirmModal.type === 'topic' 
                ? `Bạn có chắc muốn xóa toàn bộ dữ liệu của chủ đề "${selectedTopic || 'đang chọn'}"? Hành động này không thể hoàn tác.`
                : "Bạn có chắc muốn xóa TOÀN BỘ dữ liệu Bản đồ tri thức? Hành động này không thể hoàn tác."}
            </p>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setConfirmModal({ ...confirmModal, show: false })}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors font-medium"
              >
                Hủy
              </button>
              <button 
                onClick={executeClear}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold transition-colors shadow-sm"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default KnowledgeMap;
