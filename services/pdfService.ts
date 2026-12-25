import * as pdfjsLib from 'pdfjs-dist';

// Configure worker URL from CDN matching the installed version
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Trích xuất toàn bộ văn bản từ file PDF
 * Ưu tiên trích xuất trực tiếp trên client bằng pdfjs-dist.
 * Nếu client gặp sự cố (worker hoặc font), tự động fallback sang endpoint server /api/pdf/parse.
 */
export async function extractTextFromPdf(file: File): Promise<string> {
  // 1. Thử trích xuất phía client
  try {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(arrayBuffer),
      useSystemFonts: true,
      disableFontFace: true,
    });

    const doc = await loadingTask.promise;
    let fullText = '';

    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item: any) => item.str || '')
        .filter((str: string) => str.trim().length > 0)
        .join(' ');

      if (pageText.trim()) {
        fullText += `[Trang ${i}]\n${pageText}\n\n`;
      }
    }

    if (fullText.trim().length > 0) {
      return fullText.trim();
    }
  } catch (clientErr) {
    console.warn('Trích xuất PDF phía client không khả dụng, chuyển sang server:', clientErr);
  }

  // 2. Fallback sang server proxy
  try {
    const base64 = await fileToBase64(file);
    const response = await fetch('/api/pdf/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base64, filename: file.name }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `Lỗi từ máy chủ khi đọc PDF: ${response.statusText}`);
    }

    const data = await response.json();
    return data.text || '';
  } catch (serverErr: any) {
    console.error('Lỗi khi đọc file PDF:', serverErr);
    throw new Error(serverErr.message || 'Không thể trích xuất nội dung từ file PDF.');
  }
}
