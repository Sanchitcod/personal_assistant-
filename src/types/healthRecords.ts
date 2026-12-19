export type LabParamStatus =
  | 'within_range'
  | 'below_range'
  | 'above_range'
  | 'range_unavailable';

export type ExtractionConfidence = 'high' | 'medium' | 'low';

export interface LabParameter {
  id: string;
  name: string;
  value: number;
  unit: string;
  referenceMin: number | null;
  referenceMax: number | null;
  status: LabParamStatus;
  confidence: ExtractionConfidence;
  sourcePage: number;
}

export interface LabReportAnalysis {
  summary: string;
  explanations: { parameter: string; meaning: string }[];
  notableChanges: string[];
  outOfRangeNotes: string[];
  doctorQuestions: string[];
  disclaimer: string;
  sourceMode: 'gemini' | 'openai' | 'local-analytical';
  analyzedAt: string;
}

export interface VerifiedMedicalReport {
  id: string;
  reportName: string;
  reportCategory: string;
  testDate: string; // YYYY-MM-DD
  labName?: string;
  fileName: string;
  fileType: 'PDF' | 'JPG' | 'PNG';
  fileSizeBytes: number;
  uploadedAt: string;
  extractionMethod: 'pdf-text' | 'ocr' | 'manual';
  parameters: LabParameter[];
  analysis?: LabReportAnalysis;
  // Local data URL preview only for small images (< 1.5MB) — never a public URL
  previewDataUrl?: string;
}

export interface DraftExtractedReport {
  reportName: string;
  reportCategory: string;
  testDate: string;
  labName: string;
  fileName: string;
  fileType: 'PDF' | 'JPG' | 'PNG';
  fileSizeBytes: number;
  extractionMethod: 'pdf-text' | 'ocr' | 'manual';
  rawTextSnippet: string;
  parameters: LabParameter[];
  previewDataUrl?: string;
}

export const REPORT_CATEGORIES = [
  'Complete Blood Count (CBC)',
  'Lipid Profile',
  'Liver Function Test (LFT)',
  'Kidney Function Test (KFT)',
  'Thyroid Profile',
  'HbA1c & Glucose',
  'Vitamin B12 & Vitamin D',
  'Urine Analysis',
  'General Blood Test',
  'Other Laboratory Report',
] as const;
