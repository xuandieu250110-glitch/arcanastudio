import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  createSimpleDocxBytes,
  getSampleDeckExcelRows,
  getSampleDeckLines,
  getSampleDeckTxt,
  getSampleSpreadExcelRows,
  getSampleSpreadLines,
  getSampleSpreadTxt,
  parseDeckRows,
  parseDeckText,
  parseSpreadRows,
  parseSpreadText,
  type ParsedCustomDeckResult,
  type ParsedSpreadResult,
} from './fileImportParser';
import { BLUEPRINT_LIMITS, type TarotCardData } from '../types/tarot';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

async function extractPdfText(arrayBuffer: ArrayBuffer): Promise<string> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const pageTexts: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const lines: string[] = [];
    let currentLine = '';
    let lastY: number | null = null;
    for (const item of content.items) {
      if ('str' in item) {
        const y = Array.isArray(item.transform) ? item.transform[5] : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = item.str;
        } else {
          currentLine += (currentLine && item.str ? ' ' : '') + item.str;
        }
        lastY = y;
      }
    }
    if (currentLine.trim()) lines.push(currentLine.trim());
    pageTexts.push(lines.join('\n'));
  }
  return pageTexts.join('\n');
}

function getFileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot >= 0 ? fileName.slice(dot + 1).toLowerCase() : '';
}

function stripExt(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, '').trim();
}

export async function importSpreadFromFile(file: File): Promise<ParsedSpreadResult> {
  const ext = getFileExtension(file.name);

  if (ext === 'xlsx' || ext === 'xls') {
    const buf = await file.arrayBuffer();
    const workbook = XLSX.read(buf, { type: 'array' });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1 });
    return parseSpreadRows(rows);
  }

  if (ext === 'docx') {
    const buf = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buf });
    return parseSpreadText(result.value);
  }

  if (ext === 'pdf') {
    const buf = await file.arrayBuffer();
    const text = await extractPdfText(buf);
    return parseSpreadText(text);
  }

  // .txt, .csv, .md, .tsv
  const text = await file.text();
  return parseSpreadText(text);
}

export async function importCustomDeckFromFile(file: File): Promise<ParsedCustomDeckResult> {
  const ext = getFileExtension(file.name);
  const fallbackName = stripExt(file.name) || 'Bộ bài tự nhập';

  if (ext === 'json') {
    const raw = JSON.parse(await file.text()) as {
      name?: string;
      description?: string;
      rulesSummary?: string;
      cards?: Partial<TarotCardData>[];
    };
    const rawCards = Array.isArray(raw.cards) ? raw.cards : Array.isArray(raw) ? (raw as Partial<TarotCardData>[]) : [];
    const cards: TarotCardData[] = rawCards
      .slice(0, BLUEPRINT_LIMITS.MAX_CUSTOM_DECK_CARDS)
      .map((c, idx) => ({
        id: String(c.id || `custom-card-${idx + 1}`),
        number: Number(c.number ?? idx + 1),
        roman: String(c.roman || String(idx + 1).padStart(2, '0')),
        nameVi: String(c.nameVi || c.nameEn || `Lá bài ${idx + 1}`).slice(0, 100),
        nameEn: String(c.nameEn || c.nameVi || `Card ${idx + 1}`).slice(0, 100),
        arcana: 'major',
        suit: 'major',
        element: String(c.element || 'Tinh thần'),
        groupLabel: 'Bộ bài tự nhập',
        keywordsUpright: Array.isArray(c.keywordsUpright) ? c.keywordsUpright.map(String) : ['Trực giác'],
        keywordsReversed: Array.isArray(c.keywordsReversed) ? c.keywordsReversed.map(String) : ['Chiều ngược'],
        meaningUpright: String(c.meaningUpright || 'Đọc theo trực giác và bối cảnh câu hỏi.').slice(0, 1200),
        meaningReversed: String(c.meaningReversed || c.meaningUpright || 'Chiều ngược cần lưu ý kỹ hơn.').slice(0, 1200),
        advice: String(c.advice || 'Chiêm nghiệm thông điệp gắn với bối cảnh thực tế.').slice(0, 500),
        supplementalMeaning: String(c.supplementalMeaning || '').slice(0, BLUEPRINT_LIMITS.MAX_SUPPLEMENT_LEN),
        ...(typeof c.imageUrl === 'string' && c.imageUrl.trim()
          ? { imageUrl: c.imageUrl.trim().slice(0, BLUEPRINT_LIMITS.MAX_CARD_IMAGE_URL_LEN) }
          : {}),
      }));
    return {
      name: (raw.name || fallbackName).slice(0, BLUEPRINT_LIMITS.MAX_DECK_NAME_LEN),
      description: (raw.description || 'Bộ bài được nhập từ tệp JSON.').slice(0, BLUEPRINT_LIMITS.MAX_SPREAD_DESC_LEN),
      rulesSummary: (raw.rulesSummary || 'Luận giải theo tên lá, ý nghĩa gốc và phần bổ sung riêng.').slice(0, BLUEPRINT_LIMITS.MAX_ADDITION_RULE_LEN),
      cards,
    };
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const buf = await file.arrayBuffer();
    const workbook = XLSX.read(buf, { type: 'array' });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1 });
    return parseDeckRows(rows, fallbackName);
  }

  if (ext === 'docx') {
    const buf = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buf });
    return parseDeckText(result.value, fallbackName);
  }

  if (ext === 'pdf') {
    const buf = await file.arrayBuffer();
    const text = await extractPdfText(buf);
    return parseDeckText(text, fallbackName);
  }

  const text = await file.text();
  return parseDeckText(text, fallbackName);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSpreadSample(format: 'txt' | 'xlsx' | 'docx') {
  if (format === 'txt') {
    const blob = new Blob([getSampleSpreadTxt()], { type: 'text/plain;charset=utf-8' });
    triggerDownload(blob, 'mau-trai-bai.txt');
    return;
  }
  if (format === 'xlsx') {
    const ws = XLSX.utils.aoa_to_sheet(getSampleSpreadExcelRows());
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'MauTraiBai');
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    triggerDownload(
      new Blob([out], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      'mau-trai-bai.xlsx'
    );
    return;
  }
  const bytes = createSimpleDocxBytes(getSampleSpreadLines());
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  triggerDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }),
    'mau-trai-bai.docx'
  );
}

export function downloadDeckSample(format: 'txt' | 'xlsx' | 'docx') {
  if (format === 'txt') {
    const blob = new Blob([getSampleDeckTxt()], { type: 'text/plain;charset=utf-8' });
    triggerDownload(blob, 'mau-bo-bai-tam-linh.txt');
    return;
  }
  if (format === 'xlsx') {
    const ws = XLSX.utils.aoa_to_sheet(getSampleDeckExcelRows());
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'MauBoBai');
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    triggerDownload(
      new Blob([out], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      'mau-bo-bai-tam-linh.xlsx'
    );
    return;
  }
  const bytes = createSimpleDocxBytes(getSampleDeckLines());
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  triggerDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }),
    'mau-bo-bai-tam-linh.docx'
  );
}

export async function extractKnowledgeFileText(file: File): Promise<{
  title: string;
  fileName: string;
  fileType: string;
  content: string;
  summary: string;
}> {
  const ext = getFileExtension(file.name) || 'txt';
  const title = stripExt(file.name) || 'Tài liệu kiến thức';
  let rawText = '';

  if (ext === 'xlsx' || ext === 'xls') {
    const buf = await file.arrayBuffer();
    const workbook = XLSX.read(buf, { type: 'array' });
    const lines: string[] = [];
    workbook.SheetNames.forEach((sheetName) => {
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
      if (workbook.SheetNames.length > 1) {
        lines.push(`[${sheetName}]`);
      }
      rows.forEach((row) => {
        const cleaned = row.map((c) => String(c ?? '').trim()).filter(Boolean);
        if (cleaned.length > 0) lines.push(cleaned.join(' | '));
      });
    });
    rawText = lines.join('\n');
  } else if (ext === 'docx') {
    const buf = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buf });
    rawText = result.value;
  } else if (ext === 'pdf') {
    const buf = await file.arrayBuffer();
    rawText = await extractPdfText(buf);
  } else {
    rawText = await file.text();
  }

  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  const content = normalized.slice(0, BLUEPRINT_LIMITS.MAX_KNOWLEDGE_CONTENT_LEN);
  const firstSnippet = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(' ')
    .slice(0, 220);

  return {
    title: title.slice(0, BLUEPRINT_LIMITS.MAX_KNOWLEDGE_TITLE_LEN),
    fileName: file.name.slice(0, BLUEPRINT_LIMITS.MAX_KNOWLEDGE_FILENAME_LEN),
    fileType: ext.slice(0, 24),
    content,
    summary: firstSnippet.slice(0, BLUEPRINT_LIMITS.MAX_KNOWLEDGE_SUMMARY_LEN),
  };
}

export function compressAvatarImageFile(file: File, maxSizePx = 128): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = maxSizePx;
        canvas.height = maxSizePx;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Không thể khởi tạo khung xử lý ảnh.'));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSizePx, maxSizePx);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > BLUEPRINT_LIMITS.MAX_PHOTO_URL_LEN) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.45);
        }
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể đọc tệp ảnh đại diện.'));
    };
    img.src = objectUrl;
  });
}

export function compressCardImageFile(
  file: File,
  targetWidth = 220,
  targetHeight = 330
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Không thể khởi tạo khung xử lý ảnh lá bài.'));
          return;
        }
        const targetRatio = targetWidth / targetHeight;
        const imgRatio = img.width / img.height;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (imgRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        if (dataUrl.length > BLUEPRINT_LIMITS.MAX_CARD_IMAGE_URL_LEN) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.56);
        }
        if (dataUrl.length > BLUEPRINT_LIMITS.MAX_CARD_IMAGE_URL_LEN) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.38);
        }
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể đọc tệp ảnh lá bài.'));
    };
    img.src = objectUrl;
  });
}

