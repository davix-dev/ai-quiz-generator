import React, { useState } from 'react';
import { StudyMaterial } from '../types';

interface StudyViewProps {
  data: StudyMaterial;
}

const StudyView: React.FC<StudyViewProps> = ({ data }) => {
  const [copied, setCopied] = useState(false);

  // Helper to render text with custom highlighting logic
  // Replaces **text** with a highlighted span
  const renderContent = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        const content = part.slice(2, -2);
        return (
          <span key={index} className="bg-yellow-200 text-gray-900 font-semibold px-0.5 rounded">
            {content}
          </span>
        );
      }
      return part;
    });
  };

  const handleCopyBlank = () => {
    // Reconstruct the document as plain text
    let plainText = `${data.title.toUpperCase()}\n\n`;
    
    plainText += `GIỚI THIỆU\n${data.introduction}\n\n`;
    
    data.sections.forEach((section, idx) => {
      plainText += `${idx + 1}. ${section.heading.toUpperCase()}\n`;
      plainText += `${section.content}\n\n`;
    });
    
    plainText += `KẾT LUẬN\n${data.conclusion}`;

    // Remove markdown bold markers (**) using regex
    const cleanText = plainText.replace(/\*\*/g, '');

    navigator.clipboard.writeText(cleanText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden animate-fade-in-up">
      {/* Toolbar */}
      <div className="bg-gray-50 border-b border-gray-200 p-4 flex justify-between items-center sticky top-0 z-10 font-sans">
        <h2 className="text-xl font-bold text-gray-700 truncate max-w-[60%]">
          📖 Tài liệu: {data.title}
        </h2>
        <button
          onClick={handleCopyBlank}
          className={`
            flex items-center gap-2 px-4 py-2 rounded-lg text-base font-medium transition-all
            ${copied 
              ? 'bg-green-100 text-green-700 border border-green-200' 
              : 'bg-white text-indigo-600 border border-indigo-200 hover:bg-indigo-50'}
          `}
        >
          {copied ? (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              Đã sao chép
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" /></svg>
              Copy blank document
            </>
          )}
        </button>
      </div>

      {/* Content - Increased font size to text-xl */}
      <div className="p-8 sm:p-12 font-merriweather leading-relaxed text-gray-800 text-xl space-y-10">
        <div className="text-center pb-8 border-b border-gray-100">
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-6">{data.title}</h1>
        </div>

        <section>
          <h3 className="text-lg font-bold text-indigo-900 mb-4 uppercase tracking-wide font-sans">Giới thiệu</h3>
          <p className="text-gray-800">{renderContent(data.introduction)}</p>
        </section>

        {data.sections.map((section, idx) => (
          <section key={idx} className="bg-gray-50 p-8 rounded-xl border-l-8 border-indigo-500">
            <h3 className="text-3xl font-bold text-gray-900 mb-6">{section.heading}</h3>
            <p className="whitespace-pre-wrap">{renderContent(section.content)}</p>
          </section>
        ))}

        <section className="pt-8 border-t border-gray-100">
          <h3 className="text-lg font-bold text-indigo-900 mb-4 uppercase tracking-wide font-sans">Kết luận</h3>
          <p className="text-gray-800 italic">{renderContent(data.conclusion)}</p>
        </section>
      </div>
    </div>
  );
};

export default StudyView;