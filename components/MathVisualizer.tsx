import React, { useEffect, useRef, useState } from 'react';
import MarkdownRenderer from './MarkdownRenderer';

interface MathVisualizerProps {
  config: {
    type: 'function_plot' | 'variation_table';
    expression?: string;
    domain?: [number, number];
    tableData?: {
      x: string[];
      yPrime: string[];
      y: string[];
    }
  }
}

export const MathVisualizer: React.FC<MathVisualizerProps> = ({ config }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (config.type === 'function_plot' && config.expression && containerRef.current) {
      containerRef.current.innerHTML = '';
      setError(null);
      try {
        if (window.Desmos) {
          const calculator = window.Desmos.GraphingCalculator(containerRef.current, {
            expressions: false,
            settingsMenu: false,
            zoomButtons: true,
            lockViewport: false,
            border: false,
          });
          calculator.setExpression({ id: 'graph1', latex: config.expression });
          
          if (config.domain) {
            calculator.setMathBounds({
              left: config.domain[0],
              right: config.domain[1],
              bottom: config.domain[0], // approximate square view
              top: config.domain[1]
            });
          }
        } else {
          setError("Không thể tải thư viện vẽ đồ thị (Desmos).");
        }
      } catch (err) {
        console.error("Error rendering function-plot:", err);
        setError("Không thể hiển thị đồ thị: biểu thức toán học không hợp lệ.");
      }
    }
  }, [config]);

  if (config.type === 'variation_table' && config.tableData) {
    const { x, yPrime, y } = config.tableData;
    
    // Determine the number of columns (2N - 1)
    const numCols = x.length * 2 - 1;
    
    // Helper to get vertical position of y value
    const getYPosition = (val: string, idx: number, arr: string[]) => {
      // 0: bottom, 1: center, 2: top
      if (val.includes('+\\infty') || val.includes('+ \\infty')) return 2;
      if (val.includes('-\\infty') || val.includes('- \\infty')) return 0;
      
      const current = parseFloat(val.replace(/[^0-9.-]/g, ''));
      const prev = idx > 0 ? parseFloat(arr[idx-1].replace(/[^0-9.-]/g, '')) : NaN;
      const next = idx < arr.length - 1 ? parseFloat(arr[idx+1].replace(/[^0-9.-]/g, '')) : NaN;
      
      let isHigher = true;
      let isLower = true;
      
      if (!isNaN(prev)) {
        if (current > prev) isLower = false;
        else if (current < prev) isHigher = false;
      }
      if (!isNaN(next)) {
        if (current > next) isLower = false;
        else if (current < next) isHigher = false;
      }
      
      if (isHigher) return 2;
      if (isLower) return 0;
      return 1;
    };
    
    const yPositions = y.map((val, i) => getYPosition(val, i, y));

    return (
      <div className="overflow-x-auto w-full my-4 border border-gray-300 rounded-xl p-6 bg-white shadow-sm flex flex-col items-center">
        <p className="font-bold mb-4 text-center text-sm text-gray-700 uppercase tracking-wider">Bảng biến thiên</p>
        <table className="w-full max-w-2xl text-center border-collapse text-base">
          <tbody>
            <tr className="border-b-2 border-gray-300">
              <td className="p-3 font-bold border-r-2 border-gray-300 w-16 text-gray-800 bg-gray-50/50">x</td>
              {Array.from({ length: numCols }).map((_, j) => (
                <td key={`x-${j}`} className="py-3 px-1 text-center font-medium">
                  {j % 2 === 0 ? <MarkdownRenderer content={`$${x[Math.floor(j / 2)]}$`} /> : null}
                </td>
              ))}
            </tr>
            <tr className="border-b-2 border-gray-300">
              <td className="p-3 font-bold border-r-2 border-gray-300 w-16 text-gray-800 bg-gray-50/50">y'</td>
              {Array.from({ length: numCols }).map((_, j) => {
                // yPrime length is typically x.length * 2 - 3 (e.g. 5 elements for 4 x's)
                let content = '';
                if (yPrime.length === numCols) {
                  content = yPrime[j] || '';
                } else if (yPrime.length === x.length * 2 - 3) {
                  // indices 1 to numCols - 2
                  if (j > 0 && j < numCols - 1) {
                    content = yPrime[j - 1] || '';
                  }
                } else {
                  // Fallback fallback
                  content = yPrime[j] || '';
                }
                
                // Don't render empty math formula if content is empty or ||
                if (!content) return <td key={`yp-${j}`}></td>;
                if (content.includes('||')) return <td key={`yp-${j}`} className="border-x-2 border-gray-400"></td>;
                return (
                  <td key={`yp-${j}`} className="py-3 px-1 text-center font-bold text-gray-700">
                    <MarkdownRenderer content={`$${content}$`} />
                  </td>
                );
              })}
            </tr>
            <tr>
              <td className="p-3 font-bold border-r-2 border-gray-300 w-16 text-gray-800 bg-gray-50/50 align-middle">y</td>
              {Array.from({ length: numCols }).map((_, j) => {
                if (j % 2 === 0) {
                  const idx = Math.floor(j / 2);
                  const pos = yPositions[idx];
                  const alignClass = pos === 2 ? 'items-start' : pos === 0 ? 'items-end' : 'items-center';
                  return (
                    <td key={`y-${j}`} className="py-2 px-1 text-center relative h-28 align-middle">
                      <div className={`absolute inset-0 flex justify-center ${alignClass} p-2`}>
                        <MarkdownRenderer content={`$${y[idx]}$`} />
                      </div>
                    </td>
                  );
                } else {
                  // Render an arrow
                  const prevIdx = Math.floor(j / 2);
                  const nextIdx = prevIdx + 1;
                  const prevPos = yPositions[prevIdx];
                  const nextPos = yPositions[nextIdx];
                  
                  // determine arrow direction
                  let arrowObj = null;
                  if (prevPos < nextPos) {
                    // Up arrow (e.g., from 0 to 2) -> points diagonally up-right
                    arrowObj = (
                      <svg className="absolute inset-0 w-full h-full text-gray-600" preserveAspectRatio="none" viewBox="0 0 100 100">
                        <defs><marker id="head" orient="auto" markerWidth="6" markerHeight="8" refX="5" refY="4"><path d="M0,0 V8 L6,4 Z" fill="currentColor" /></marker></defs>
                        <line x1="10" y1="80" x2="90" y2="20" stroke="currentColor" strokeWidth="2" markerEnd="url(#head)" />
                      </svg>
                    );
                  } else if (prevPos > nextPos) {
                    // Down arrow (e.g., from 2 to 0) -> points diagonally down-right
                    arrowObj = (
                      <svg className="absolute inset-0 w-full h-full text-gray-600" preserveAspectRatio="none" viewBox="0 0 100 100">
                        <defs><marker id="head" orient="auto" markerWidth="6" markerHeight="8" refX="5" refY="4"><path d="M0,0 V8 L6,4 Z" fill="currentColor" /></marker></defs>
                        <line x1="10" y1="20" x2="90" y2="80" stroke="currentColor" strokeWidth="2" markerEnd="url(#head)" />
                      </svg>
                    );
                  } else {
                    // Horizontal arrow
                    arrowObj = (
                      <svg className="absolute inset-0 w-full h-full text-gray-600" preserveAspectRatio="none" viewBox="0 0 100 100">
                        <defs><marker id="head" orient="auto" markerWidth="6" markerHeight="8" refX="5" refY="4"><path d="M0,0 V8 L6,4 Z" fill="currentColor" /></marker></defs>
                        <line x1="10" y1="50" x2="90" y2="50" stroke="currentColor" strokeWidth="2" markerEnd="url(#head)" />
                      </svg>
                    );
                  }
                  
                  return (
                    <td key={`y-${j}`} className="p-0 relative h-28 w-16 align-middle">
                      {arrowObj}
                    </td>
                  );
                }
              })}
            </tr>
          </tbody>
        </table>
      </div>
    );
  }

  if (config.type === 'function_plot') {
    return (
      <div className="flex flex-col items-center justify-center my-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        {error ? (
          <p className="text-red-500 font-medium">{error}</p>
        ) : (
          <div ref={containerRef} className="w-full justify-center h-[300px]" style={{ minHeight: '300px' }} />
        )}
      </div>
    );
  }

  return null;
};
