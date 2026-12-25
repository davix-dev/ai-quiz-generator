import React, { useState, useEffect } from 'react';
import { QuizQuestion } from '../types';
import MarkdownRenderer from './MarkdownRenderer';
import { MathVisualizer } from './MathVisualizer';

interface QuizCardProps {
  data: QuizQuestion;
  index: number;
  onAnswer: (questionIndex: number, answer: number | string, isCorrect: boolean) => void;
  onFeynmanChallenge?: (concept: string) => void;
}

const QuizCard: React.FC<QuizCardProps> = ({ data, index, onAnswer, onFeynmanChallenge }) => {
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [shortAnswerText, setShortAnswerText] = useState("");
  const [tfAnswers, setTfAnswers] = useState<Record<number, boolean | null>>({});
  const [isRevealed, setIsRevealed] = useState(false);
  const [isShortAnswerCorrect, setIsShortAnswerCorrect] = useState(false);

  // Reset state when data changes (e.g. new quiz)
  useEffect(() => {
    setSelectedOption(null);
    setShortAnswerText("");
    setTfAnswers({});
    setIsRevealed(false);
    setIsShortAnswerCorrect(false);
  }, [data]);

  const handleSelect = (optionIndex: number) => {
    if (isRevealed) return;
    setSelectedOption(optionIndex);
    setIsRevealed(true);
    const isCorrect = optionIndex === data.correctAnswerIndex;
    onAnswer(index, optionIndex, isCorrect);
  };

  const handleShortAnswerSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isRevealed || !shortAnswerText.trim()) return;
    
    setIsRevealed(true);
    const normalizedUser = shortAnswerText.trim().toLowerCase();
    const normalizedCorrect = (data.correctTextAnswer || "").trim().toLowerCase();
    const correct = normalizedCorrect !== "" && normalizedCorrect === normalizedUser;
    
    setIsShortAnswerCorrect(correct);
    onAnswer(index, shortAnswerText, correct);
  };

  const handleTfToggle = (tfIndex: number) => {
    if (isRevealed) return;
    setTfAnswers(prev => {
      const current = prev[tfIndex];
      let next: boolean | null = null;
      if (current === null || current === undefined) next = true;
      else if (current === true) next = false;
      else next = null;
      return { ...prev, [tfIndex]: next };
    });
  };

  const handleTfSubmit = () => {
    if (isRevealed) return;
    setIsRevealed(true);
    
    let isAllCorrect = true;
    if (data.trueFalseQueries) {
      data.trueFalseQueries.forEach((q, idx) => {
        if (tfAnswers[idx] !== q.isTrue) isAllCorrect = false;
      });
    }
    onAnswer(index, JSON.stringify(tfAnswers), isAllCorrect);
  };

  const getTfButtonStyles = (tfIndex: number, currentState: boolean | null, isTrue: boolean) => {
    const base = "w-12 h-12 rounded-lg font-bold text-xl flex items-center justify-center transition-all duration-200 border-2 flex-shrink-0";
    
    if (isRevealed) {
      const isCorrect = currentState === isTrue;
      if (isCorrect) {
        return `${base} bg-green-500 text-white border-green-600`;
      } else {
        return `${base} bg-red-500 text-white border-red-600 opacity-80`;
      }
    }

    if (currentState === true) return `${base} bg-green-100 text-green-700 border-green-500 hover:bg-green-200`;
    if (currentState === false) return `${base} bg-red-100 text-red-700 border-red-500 hover:bg-red-200`;
    return `${base} bg-gray-100 text-gray-400 border-gray-300 hover:bg-gray-200`;
  };

  const getOptionClass = (optionIndex: number) => {
    // Base styles
    // group class allows children (like the circle) to react to parent hover
    const baseClass = "w-full text-left p-4 rounded-xl border-2 transition-all duration-300 ease-out flex items-center gap-4 text-lg relative group overflow-hidden";
    
    if (!isRevealed) {
      // Interactive state (Hover/Active)
      // hover:-translate-y-1 gives a lifting effect
      return `${baseClass} hover:bg-indigo-50 hover:border-indigo-400 hover:shadow-lg hover:-translate-y-1 active:scale-[0.98] border-gray-200 bg-white text-gray-700`;
    }

    if (optionIndex === data.correctAnswerIndex) {
      // Correct Answer: Green, scaled up slightly, heavy border
      return `${baseClass} bg-green-50 border-green-500 text-green-900 font-medium shadow-md scale-[1.02] ring-4 ring-green-100 z-10`;
    }

    if (optionIndex === selectedOption && optionIndex !== data.correctAnswerIndex) {
      // Wrong Answer: Red, shake animation
      return `${baseClass} bg-red-50 border-red-400 text-red-900 animate-shake`;
    }

    // Other options: Fade out/Blur slightly
    return `${baseClass} border-gray-100 text-gray-400 opacity-50 grayscale`;
  };

  const getCircleClass = (optionIndex: number) => {
     const baseClass = "w-10 h-10 rounded-full flex items-center justify-center text-base font-bold flex-shrink-0 transition-transform duration-300";
     
     if (isRevealed) {
        if (optionIndex === data.correctAnswerIndex) return `${baseClass} bg-green-500 text-white scale-110 shadow-sm`;
        if (optionIndex === selectedOption) return `${baseClass} bg-red-500 text-white shadow-sm`;
        return `${baseClass} bg-gray-200 text-gray-400`;
     }
     
     // Hover effect on the letter circle
     return `${baseClass} bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100 group-hover:scale-110 group-hover:rotate-12 shadow-sm`;
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden mb-8 transition-shadow hover:shadow-md">
      <div className="p-8">
        <h3 className="text-2xl font-semibold text-gray-800 mb-8 leading-snug flex items-start">
          <span className="text-indigo-600 mr-3 inline-block bg-indigo-50 px-3 py-1 rounded-lg text-xl border border-indigo-100 whitespace-nowrap">
            Câu {index + 1}
          </span>
          <div className="flex-grow">
            {data.sourceNumber != null && (
              <p className="text-xs font-semibold text-slate-400 mb-1">
                Nguồn: câu {data.sourceNumber}{data.sourceFile ? ` · ${data.sourceFile}` : ''}
              </p>
            )}
            <MarkdownRenderer content={data.question} />
          </div>
        </h3>
        
        {data.hasMathGraph && data.mathGraphConfig && (
          <div className="mb-6">
            <MathVisualizer config={data.mathGraphConfig} />
          </div>
        )}

        {data.type === 'true_false' && data.trueFalseQueries ? (
          <div className="space-y-6">
            <h3 className="font-bold text-gray-800 text-lg mb-4 border-b pb-2">
              Các mệnh đề sau Đúng hay Sai?
            </h3>
            {data.trueFalseQueries.map((q, idx) => (
              <div key={idx} className="flex flex-col border-b border-gray-100 last:border-0 pb-6 last:pb-0">
                  <div className="flex items-start gap-4">
                      <div className="flex-1 pt-2">
                          <span className="font-bold text-indigo-600 mr-2 text-lg">{String.fromCharCode(97 + idx)}.</span>
                          <span className="text-gray-800 text-lg"><MarkdownRenderer content={q.content} /></span>
                      </div>
                      <button
                          onClick={() => handleTfToggle(idx)}
                          className={getTfButtonStyles(idx, tfAnswers[idx] || null, q.isTrue)}
                          disabled={isRevealed}
                      >
                          {tfAnswers[idx] === true ? 'Đ' : tfAnswers[idx] === false ? 'S' : ''}
                      </button>
                  </div>
                  {isRevealed && (
                      <div className="mt-3 ml-0 sm:ml-8 p-3 bg-blue-50 rounded-lg text-blue-900 border-l-4 border-blue-400 animate-fade-in">
                         <div className="font-semibold mb-1">
                             {tfAnswers[idx] === q.isTrue ? (
                                 <span className="text-green-600">✅ Đúng.</span>
                             ) : (
                                 <span className="text-red-600">❌ Sai. Đáp án đúng là: {q.isTrue ? 'Đúng' : 'Sai'}.</span>
                             )}
                         </div>
                         <p className="text-gray-700 text-sm">
                             {q.explanation}
                         </p>
                      </div>
                  )}
              </div>
            ))}
            {!isRevealed && (
              <div className="mt-6 flex flex-col items-end">
                <p className="mb-2 text-sm text-gray-500 italic">* Nhấn vào ô vuông để chuyển đổi: Trống ➝ Đúng (Đ) ➝ Sai (S)</p>
                <button
                  onClick={handleTfSubmit}
                  disabled={data.trueFalseQueries.some((_, idx) => tfAnswers[idx] === undefined || tfAnswers[idx] === null)}
                  className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                >
                  Kiểm tra
                </button>
              </div>
            )}
          </div>
        ) : data.type === 'short_answer' ? (
          <form onSubmit={handleShortAnswerSubmit} className="space-y-4">
            <div className={`flex items-center rounded-xl border-2 transition-all duration-300 p-2 overflow-hidden ${isRevealed ? (isShortAnswerCorrect ? 'border-green-500 bg-green-50' : 'border-red-400 bg-red-50') : 'border-indigo-200 focus-within:border-indigo-500 focus-within:ring-4 focus-within:ring-indigo-100'}`}>
              <input 
                type="text" 
                value={shortAnswerText}
                onChange={(e) => setShortAnswerText(e.target.value)}
                disabled={isRevealed}
                placeholder="Nhập câu trả lời của bạn..."
                className="flex-grow bg-transparent outline-none px-4 py-3 text-lg text-gray-800 w-full"
              />
              {!isRevealed && (
                <button
                  type="submit"
                  disabled={!shortAnswerText.trim()}
                  className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors flex-shrink-0"
                >
                  Kiểm tra
                </button>
              )}
            </div>
            {isRevealed && (
              <div className="mt-4 p-4 rounded-xl border border-gray-200 bg-white shadow-sm flex items-start gap-3">
                <div className={`p-2 rounded-full text-white flex-shrink-0 ${isShortAnswerCorrect ? 'bg-green-500' : 'bg-red-500'}`}>
                   {isShortAnswerCorrect ? (
                     <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                   ) : (
                     <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
                   )}
                </div>
                <div>
                   <p className={`font-bold text-lg mb-1 ${isShortAnswerCorrect ? 'text-green-700' : 'text-red-700'}`}>
                     {isShortAnswerCorrect ? 'Tuyệt vời! Bạn đã trả lời đúng.' : 'Chưa chính xác.'}
                   </p>
                   {!isShortAnswerCorrect && data.correctTextAnswer && (
                     <p className="text-gray-700 font-medium">Đáp án chuẩn: <span className="text-indigo-700 bg-indigo-50 px-2 py-1 rounded inline-block mt-1 font-bold">{data.correctTextAnswer}</span></p>
                   )}
                </div>
              </div>
            )}
          </form>
        ) : (
          <div className="space-y-4">
            {data.options && data.options.map((option, idx) => (
              <button
                key={idx}
                onClick={() => handleSelect(idx)}
                disabled={isRevealed}
                className={getOptionClass(idx)}
              >
                <div className={getCircleClass(idx)}>
                  {String.fromCharCode(65 + idx)}
                </div>
                <div className="flex-grow font-medium">
                  <MarkdownRenderer content={option} />
                </div>
                
                {/* Result Icons */}
                {isRevealed && idx === data.correctAnswerIndex && (
                  <div className="bg-green-500 text-white p-1 rounded-full animate-fade-in-up shadow-sm">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                )}
                {isRevealed && idx === selectedOption && idx !== data.correctAnswerIndex && (
                   <div className="bg-red-500 text-white p-1 rounded-full animate-fade-in shadow-sm">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                   </div>
                )}
              </button>
            ))}
          </div>
        )}

        {isRevealed && (
          <div className="mt-8 p-6 bg-indigo-50 text-indigo-900 rounded-xl border border-indigo-100 animate-fade-in-up">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
              <p className="font-bold flex items-center gap-2 text-lg">
                <span className="text-2xl">💡</span>
                Giải thích chi tiết
              </p>
              {/* Feynman Challenge Button - Hidden to save tokens */}
              {/* 
              {onFeynmanChallenge && (
                <button
                  onClick={() => onFeynmanChallenge(data.question)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-bold shadow-sm"
                >
                  <span>🎓 Thử thách Feynman</span>
                </button>
              )}
              */}
            </div>
            <div className="text-lg leading-relaxed pl-1">
              <MarkdownRenderer content={data.explanation} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default QuizCard;