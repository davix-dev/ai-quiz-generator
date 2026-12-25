import React, { useState, useEffect } from 'react';
import { AlgorithmQuiz } from '../types';

interface AlgorithmCardProps {
  data: AlgorithmQuiz;
  onReset: () => void;
}

type ToggleState = 'Đ' | 'S' | null;

const AlgorithmCard: React.FC<AlgorithmCardProps> = ({ data, onReset }) => {
  const [answers, setAnswers] = useState<Record<string, ToggleState>>({
    a: null, b: null, c: null, d: null
  });
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Reset state when data changes
  useEffect(() => {
    setAnswers({ a: null, b: null, c: null, d: null });
    setIsSubmitted(false);
  }, [data]);

  // Trigger Prism syntax highlighting
  useEffect(() => {
    const Prism = (window as any).Prism;
    if (Prism) {
      Prism.highlightAll();
    }
  }, [data.code_snippet]);

  const handleToggle = (id: string) => {
    if (isSubmitted) return;
    
    setAnswers(prev => {
      const current = prev[id];
      let next: ToggleState = null;
      if (current === null) next = 'Đ';
      else if (current === 'Đ') next = 'S';
      else next = null; // S -> null

      return { ...prev, [id]: next };
    });
  };

  const handleSubmit = () => {
    setIsSubmitted(true);
  };

  const getButtonStyles = (id: string, currentState: ToggleState) => {
    const base = "w-12 h-12 rounded-lg font-bold text-xl flex items-center justify-center transition-all duration-200 border-2 flex-shrink-0";
    
    if (isSubmitted) {
      // Show result logic
      const correctAns = data.questions.find(q => q.id === id)?.correct_answer;
      const userAns = answers[id];
      const isCorrect = userAns === correctAns;

      if (isCorrect) {
        return `${base} bg-green-500 text-white border-green-600`;
      } else {
        return `${base} bg-red-500 text-white border-red-600 opacity-80`;
      }
    }

    // Interactive state
    if (currentState === 'Đ') return `${base} bg-green-100 text-green-700 border-green-500 hover:bg-green-200`;
    if (currentState === 'S') return `${base} bg-red-100 text-red-700 border-red-500 hover:bg-red-200`;
    return `${base} bg-gray-100 text-gray-400 border-gray-300 hover:bg-gray-200`;
  };

  const calculateScore = () => {
    let score = 0;
    data.questions.forEach(q => {
      if (answers[q.id] === q.correct_answer) score++;
    });
    return score;
  };

  return (
    <div className="animate-fade-in-up pb-10">
        {/* Header and Controls */}
        <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900">
                🧩 Thuật toán: <span className="text-indigo-600">{data.algorithm_name}</span>
            </h2>
             <button 
                onClick={onReset}
                className="text-gray-500 hover:text-indigo-600 font-medium text-sm flex items-center gap-1"
            >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                Tạo bài khác
            </button>
        </div>

      <div className="flex flex-col gap-8">
        {/* Code Snippet - Adjusted to fit content width */}
        <div className="overflow-x-auto pb-2">
            <div className="bg-slate-900 rounded-xl overflow-hidden shadow-xl border border-slate-700 w-fit min-w-min">
              <div className="bg-slate-800 px-4 py-2 flex items-center gap-2 border-b border-slate-700">
                <div className="flex gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-red-500"></div>
                    <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                    <div className="w-3 h-3 rounded-full bg-green-500"></div>
                </div>
                <span className="text-xs text-slate-400 font-mono ml-2">main.py</span>
              </div>
              <pre className="p-4 text-sm sm:text-base font-mono leading-relaxed text-slate-300 whitespace-pre !bg-transparent !m-0">
                <code className="language-python !bg-transparent !text-sm !sm:text-base !font-mono !text-slate-300">{data.code_snippet}</code>
              </pre>
            </div>
        </div>

        {/* Questions */}
        <div className="space-y-6 max-w-4xl">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
            <h3 className="font-bold text-gray-800 text-lg mb-6 border-b pb-2">
              Các mệnh đề sau Đúng hay Sai?
            </h3>
            
            <div className="space-y-6">
              {data.questions.map((q) => (
                <div key={q.id} className="flex flex-col border-b border-gray-100 last:border-0 pb-6 last:pb-0">
                    <div className="flex items-start gap-4">
                        <div className="flex-1 pt-2">
                            <span className="font-bold text-indigo-600 mr-2 text-lg">{q.id.toUpperCase()}.</span>
                            <span className="text-gray-800 text-lg">{q.content}</span>
                        </div>
                        <button
                            onClick={() => handleToggle(q.id)}
                            className={getButtonStyles(q.id, answers[q.id])}
                            disabled={isSubmitted}
                        >
                            {answers[q.id] || ""}
                        </button>
                    </div>

                    {/* Inline Explanation */}
                    {isSubmitted && (
                        <div className="mt-3 ml-0 sm:ml-8 p-3 bg-blue-50 rounded-lg text-blue-900 text-base border-l-4 border-blue-400 animate-fade-in">
                           <div className="font-semibold mb-1">
                               {answers[q.id] === q.correct_answer ? (
                                   <span className="text-green-600">✅ Bạn đã trả lời đúng.</span>
                               ) : (
                                   <span className="text-red-600">❌ Sai. Đáp án đúng là: {q.correct_answer === 'Đ' ? 'Đúng' : 'Sai'}.</span>
                               )}
                           </div>
                           <p className="text-gray-700 text-sm sm:text-base">
                               {q.explanation}
                           </p>
                        </div>
                    )}
                </div>
              ))}
            </div>

            {!isSubmitted && (
                <div className="mt-8">
                     <button
                        onClick={handleSubmit}
                        disabled={Object.values(answers).every(v => v === null)}
                        className="w-full sm:w-auto px-8 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold rounded-xl shadow transition-all active:scale-[0.98]"
                     >
                        Kiểm tra kết quả
                     </button>
                     <p className="mt-3 text-sm text-gray-500 italic">
                        * Nhấn vào ô vuông để chuyển đổi: Trống ➝ Đúng (Đ) ➝ Sai (S)
                     </p>
                </div>
            )}
            
            {isSubmitted && (
                 <div className="mt-6 pt-4 border-t border-gray-100">
                    <p className="text-xl font-bold text-gray-800">
                        Tổng điểm: <span className="text-indigo-600">{calculateScore()}/{data.questions.length}</span>
                    </p>
                 </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AlgorithmCard;