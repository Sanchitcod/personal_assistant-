import { generateId, sanitizeText } from '@/lib/utils';
import type {
  DraftExtractedReport,
  LabParameter,
  LabParamStatus,
  VerifiedMedicalReport,
} from '@/types/healthRecords';

export function computeParamStatus(
  value: number,
  min: number | null,
  max: number | null
): LabParamStatus {
  if (min === null && max === null) return 'range_unavailable';
  if (min !== null && value < min) return 'below_range';
  if (max !== null && value > max) return 'above_range';
  return 'within_range';
}

export function inferReportCategory(text: string, fileName: string): string {
  const combined = `${fileName} ${text}`.toLowerCase();
  if (/complete blood count|\bcbc\b|hemoglobin|haemoglobin|platelet|wbc|rbc/.test(combined)) {
    return 'Complete Blood Count (CBC)';
  }
  if (/lipid|cholesterol|ldl|hdl|triglyceride/.test(combined)) {
    return 'Lipid Profile';
  }
  if (/liver function|\blft\b|sgot|sgpt|bilirubin|alt|ast|alp/.test(combined)) {
    return 'Liver Function Test (LFT)';
  }
  if (/kidney function|\bkft\b|\brft\b|creatinine|egfr|urea|bun/.test(combined)) {
    return 'Kidney Function Test (KFT)';
  }
  if (/thyroid|\btsh\b|\bt3\b|\bt4\b/.test(combined)) {
    return 'Thyroid Profile';
  }
  if (/hba1c|glucose|fasting blood sugar|fbs|ppbs/.test(combined)) {
    return 'HbA1c & Glucose';
  }
  if (/vitamin\s*d|vitamin\s*b12|25-oh|cyanocobalamin/.test(combined)) {
    return 'Vitamin B12 & Vitamin D';
  }
  if (/urine|urinalysis|pus cells/.test(combined)) {
    return 'Urine Analysis';
  }
  if (/blood|serum|lab|pathology/.test(combined)) {
    return 'General Blood Test';
  }
  return 'Other Laboratory Report';
}

function detectDateFromText(text: string): string {
  // Match YYYY-MM-DD
  const iso = /\b(20\d{2}-\d{2}-\d{2})\b/.exec(text);
  if (iso) return iso[1];

  // Match DD/MM/YYYY or DD-MM-YYYY
  const dmy = /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/.exec(text);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3];
    if (Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= 31) {
      return `${year}-${month}-${day}`;
    }
  }

  return new Date().toISOString().slice(0, 10);
}

function detectLabName(text: string): string {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 12);
  const labLine = lines.find((l) =>
    /(diagnostics|laboratory|laboratories|pathology|hospital|clinic|labs|health check|medical center)/i.test(l)
  );
  return labLine ? sanitizeText(labLine, 80) : '';
}

const IGNORE_NAMES = /^(page|date|time|age|sex|gender|name|patient|phone|id|ref|uhid|sample|report|collected|reported|result|value|unit|normal|range|biological|parameter|test|method|note|comment|address|doctor|referred|printed|total|header)$/i;

/**
 * Deterministic regex-based laboratory parameter extractor.
 * Never assumes reference ranges — parses only what is actually printed in text.
 */
export function extractLabParametersFromText(
  pages: { page: number; text: string }[]
): LabParameter[] {
  const results: LabParameter[] = [];
  const seenNames = new Set<string>();

  // Pattern: <Name>  <Value>  <Optional Unit>  <Optional Min - Max>
  const lineRegex =
    /^([A-Za-z][A-Za-z0-9\s\-\(\)\/,%'.]{1,48}?)\s+([<>]?\s*\d{1,5}(?:\.\d{1,3})?)\s*([a-zA-Z%µμ\/^0-9·\.\-\*]{0,16})?(?:\s+(?:normal|ref(?:erence)?|range)?[:\s]*(\d{1,5}(?:\.\d{1,3})?)\s*(?:-|–|—|to)\s*(\d{1,5}(?:\.\d{1,3})?))?/i;

  for (const { page, text } of pages) {
    const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim());
    for (const rawLine of lines) {
      if (rawLine.length < 4 || rawLine.length > 140) continue;
      const m = lineRegex.exec(rawLine);
      if (!m) continue;

      const name = sanitizeText(m[1].replace(/[:\-]+$/, '').trim(), 60);
      if (name.length < 2 || IGNORE_NAMES.test(name) || /^\d+$/.test(name)) continue;

      const numStr = m[2].replace(/[<>]/g, '').trim();
      const value = Number(numStr);
      if (Number.isNaN(value) || !Number.isFinite(value)) continue;

      const unitRaw = (m[3] || '').trim();
      // Skip likely dates/IDs/noise without sensible lab unit
      const hasRange = Boolean(m[4] && m[5]);
      const validUnit =
        unitRaw &&
        !/^(to|and|the|for|of|in|on|at|by|is|date|page|time|am|pm)$/i.test(unitRaw) &&
        !/^\d{4}$/.test(unitRaw);

      if (!validUnit && !hasRange) continue;

      const referenceMin = m[4] ? Number(m[4]) : null;
      const referenceMax = m[5] ? Number(m[5]) : null;
      const unit = validUnit ? sanitizeText(unitRaw, 20) : '';

      const key = name.toLowerCase();
      if (seenNames.has(key)) continue;
      seenNames.add(key);

      const confidence: LabParameter['confidence'] =
        validUnit && hasRange ? 'high' : validUnit || hasRange ? 'medium' : 'low';

      results.push({
        id: generateId('lp'),
        name,
        value,
        unit,
        referenceMin: referenceMin !== null && !Number.isNaN(referenceMin) ? referenceMin : null,
        referenceMax: referenceMax !== null && !Number.isNaN(referenceMax) ? referenceMax : null,
        status: computeParamStatus(value, referenceMin, referenceMax),
        confidence,
        sourcePage: page,
      });
    }
  }

  return results;
}

/**
 * Extracts text from a PDF file using pdfjs-dist.
 * Falls back to OCR (tesseract.js) on scanned/image-only pages when text is sparse.
 */
export async function processMedicalDocument(
  file: File,
  onProgress?: (pct: number, stage: string) => void
): Promise<DraftExtractedReport> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const fileType: DraftExtractedReport['fileType'] = isPdf
    ? 'PDF'
    : file.name.toLowerCase().endsWith('.png')
      ? 'PNG'
      : 'JPG';

  let previewDataUrl: string | undefined;
  if (!isPdf && file.size <= 1.5 * 1024 * 1024) {
    previewDataUrl = await new Promise<string | undefined>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(file);
    });
  }

  const pages: { page: number; text: string }[] = [];
  let extractionMethod: DraftExtractedReport['extractionMethod'] = isPdf ? 'pdf-text' : 'ocr';

  if (isPdf) {
    onProgress?.(15, 'Reading PDF pages...');
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const maxPages = Math.min(pdf.numPages, 12);

    let totalChars = 0;
    for (let i = 1; i <= maxPages; i++) {
      onProgress?.(15 + Math.round((i / maxPages) * 40), `Extracting text from page ${i}/${maxPages}...`);
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      // Reconstruct visual lines by grouping items with similar Y coordinate
      const lineMap = new Map<number, { x: number; str: string }[]>();
      for (const item of textContent.items) {
        if ('str' in item && item.str.trim()) {
          const yBucket = Math.round(item.transform[5] / 4) * 4;
          const row = lineMap.get(yBucket) || [];
          row.push({ x: item.transform[4], str: item.str });
          lineMap.set(yBucket, row);
        }
      }
      const reconstructed = Array.from(lineMap.entries())
        .sort(([a], [b]) => b - a)
        .map(([, items]) =>
          items
            .sort((a, b) => a.x - b.x)
            .map((t) => t.str)
            .join(' ')
        )
        .join('\n');

      totalChars += reconstructed.trim().length;
      pages.push({ page: i, text: reconstructed });
    }

    // OCR fallback if scanned PDF has very little selectable text
    if (totalChars < 40) {
      extractionMethod = 'ocr';
      onProgress?.(60, 'Scanned PDF detected — running OCR fallback...');
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng');
      const ocrPages: { page: number; text: string }[] = [];
      try {
        const ocrLimit = Math.min(maxPages, 3);
        for (let i = 1; i <= ocrLimit; i++) {
          onProgress?.(60 + Math.round((i / ocrLimit) * 30), `OCR scanning page ${i}/${ocrLimit}...`);
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 1.75 });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport, canvas } as Parameters<typeof page.render>[0]).promise;
            const { data } = await worker.recognize(canvas);
            ocrPages.push({ page: i, text: data.text });
          }
        }
        pages.splice(0, pages.length, ...ocrPages);
      } finally {
        await worker.terminate();
      }
    }
  } else {
    onProgress?.(25, 'Running OCR on uploaded image...');
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('eng');
    try {
      const { data } = await worker.recognize(file);
      pages.push({ page: 1, text: data.text });
    } finally {
      await worker.terminate();
    }
  }

  onProgress?.(92, 'Structuring laboratory parameters...');
  const fullText = pages.map((p) => p.text).join('\n');
  const parameters = extractLabParametersFromText(pages);
  const reportCategory = inferReportCategory(fullText, file.name);
  const testDate = detectDateFromText(fullText);
  const labName = detectLabName(fullText);

  onProgress?.(100, 'Extraction ready for your verification.');

  return {
    reportName: sanitizeText(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), 80) || reportCategory,
    reportCategory,
    testDate,
    labName,
    fileName: sanitizeText(file.name, 100),
    fileType,
    fileSizeBytes: file.size,
    extractionMethod: parameters.length > 0 ? extractionMethod : 'manual',
    rawTextSnippet: fullText.slice(0, 6000),
    parameters,
    previewDataUrl,
  };
}

export interface HistoricalParamSeries {
  key: string;
  name: string;
  unit: string;
  points: {
    reportId: string;
    reportName: string;
    testDate: string;
    value: number;
    referenceMin: number | null;
    referenceMax: number | null;
    status: LabParamStatus;
  }[];
  hasUnitMismatch: boolean;
}

/**
 * Groups verified lab parameters across reports by normalized name & compatible unit.
 * Never mixes incompatible units on the same trend line.
 */
export function buildHistoricalParamMap(
  reports: VerifiedMedicalReport[]
): HistoricalParamSeries[] {
  const groups = new Map<string, HistoricalParamSeries>();
  const unitsByName = new Map<string, Set<string>>();

  for (const r of reports) {
    for (const p of r.parameters) {
      const normName = p.name.toLowerCase().trim();
      const normUnit = p.unit.toLowerCase().trim() || 'unitless';
      const set = unitsByName.get(normName) || new Set<string>();
      set.add(normUnit);
      unitsByName.set(normName, set);

      const groupKey = `${normName}|${normUnit}`;
      const existing = groups.get(groupKey) || {
        key: groupKey,
        name: p.name,
        unit: p.unit,
        points: [],
        hasUnitMismatch: false,
      };
      existing.points.push({
        reportId: r.id,
        reportName: r.reportName,
        testDate: r.testDate,
        value: p.value,
        referenceMin: p.referenceMin,
        referenceMax: p.referenceMax,
        status: p.status,
      });
      groups.set(groupKey, existing);
    }
  }

  return Array.from(groups.values())
    .map((series) => {
      const normName = series.name.toLowerCase().trim();
      return {
        ...series,
        hasUnitMismatch: (unitsByName.get(normName)?.size ?? 1) > 1,
        points: series.points.sort((a, b) => a.testDate.localeCompare(b.testDate)),
      };
    })
    .sort((a, b) => b.points.length - a.points.length || a.name.localeCompare(b.name));
}
