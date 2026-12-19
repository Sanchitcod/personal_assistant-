import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { Button, Input, Label, Modal, Select } from '@/components/ui/primitives';
import { cn, formatDisplayDate, generateId, sanitizeText } from '@/lib/utils';
import { aiAnalyzeLabReport, aiExtractLabParameters } from '@/services/aiClient';
import {
  REPORT_CATEGORIES,
  type DraftExtractedReport,
  type LabParameter,
  type LabReportAnalysis,
  type VerifiedMedicalReport,
} from '@/types/healthRecords';
import {
  buildHistoricalParamMap,
  computeParamStatus,
  processMedicalDocument,
} from '@/utils/labParser';

const REPORTS_STORAGE_KEY = 'morrow_medical_reports_v1';

function loadVerifiedReports(): VerifiedMedicalReport[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(REPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveVerifiedReports(reports: VerifiedMedicalReport[]) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(reports));
  } catch (err) {
    console.error('Failed to persist medical reports:', err);
  }
}

interface HealthRecordsSectionProps {
  isLight: boolean;
}

export function HealthRecordsSection({ isLight }: HealthRecordsSectionProps) {
  const [reports, setReports] = React.useState<VerifiedMedicalReport[]>(() =>
    loadVerifiedReports()
  );
  const [dragActive, setDragActive] = React.useState(false);
  const [processing, setProcessing] = React.useState<{
    pct: number;
    stage: string;
  } | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [allowAIExtract, setAllowAIExtract] = React.useState(false);

  // Verification modal state
  const [draft, setDraft] = React.useState<DraftExtractedReport | null>(null);

  // Selected report inspection + AI analysis
  const [selectedReportId, setSelectedReportId] = React.useState<string | null>(null);
  const [analyzing, setAnalyzing] = React.useState(false);
  const [analysisConsent, setAnalysisConsent] = React.useState(false);

  // Historical parameter tracking
  const [selectedParamKey, setSelectedParamKey] = React.useState<string>('');
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const selectedReport = React.useMemo(
    () => reports.find((r) => r.id === selectedReportId) || null,
    [reports, selectedReportId]
  );

  const historicalSeries = React.useMemo(
    () => buildHistoricalParamMap(reports),
    [reports]
  );

  React.useEffect(() => {
    if (!selectedParamKey && historicalSeries.length > 0) {
      setSelectedParamKey(historicalSeries[0].key);
    }
  }, [historicalSeries, selectedParamKey]);

  const activeSeries =
    historicalSeries.find((s) => s.key === selectedParamKey) || historicalSeries[0] || null;

  const totalParams = reports.reduce((acc, r) => acc + r.parameters.length, 0);
  const outOfRangeCount = reports.reduce(
    (acc, r) =>
      acc +
      r.parameters.filter(
        (p) => p.status === 'below_range' || p.status === 'above_range'
      ).length,
    0
  );
  const latestReport = [...reports].sort((a, b) =>
    b.testDate.localeCompare(a.testDate)
  )[0];

  const handleFile = async (file: File) => {
    setUploadError(null);
    const nameLow = file.name.toLowerCase();
    const validType =
      file.type === 'application/pdf' ||
      file.type === 'image/jpeg' ||
      file.type === 'image/png' ||
      nameLow.endsWith('.pdf') ||
      nameLow.endsWith('.jpg') ||
      nameLow.endsWith('.jpeg') ||
      nameLow.endsWith('.png');

    if (!validType) {
      setUploadError('Unsupported file format. Please upload a PDF, JPG, or PNG report.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setUploadError('File exceeds the 15 MB safety limit.');
      return;
    }

    try {
      setProcessing({ pct: 10, stage: 'Starting secure local extraction...' });
      const extracted = await processMedicalDocument(file, (pct, stage) => {
        setProcessing({ pct, stage });
      });

      // Optional AI-assisted extraction only when user explicitly consented
      if (allowAIExtract && extracted.rawTextSnippet.trim().length > 20) {
        setProcessing({ pct: 95, stage: 'Refining extracted parameters via server AI...' });
        const aiRes = await aiExtractLabParameters(
          extracted.rawTextSnippet,
          extracted.fileName
        );
        if (Array.isArray(aiRes.parameters) && aiRes.parameters.length > 0) {
          extracted.parameters = aiRes.parameters
            .filter((p) => p.name && typeof p.value === 'number' && !Number.isNaN(p.value))
            .map((p) => {
              const rMin = typeof p.referenceMin === 'number' ? p.referenceMin : null;
              const rMax = typeof p.referenceMax === 'number' ? p.referenceMax : null;
              return {
                id: generateId('lp'),
                name: sanitizeText(String(p.name), 60),
                value: p.value as number,
                unit: sanitizeText(String(p.unit || ''), 20),
                referenceMin: rMin,
                referenceMax: rMax,
                status: computeParamStatus(p.value as number, rMin, rMax),
                confidence:
                  p.confidence === 'high' || p.confidence === 'medium' || p.confidence === 'low'
                    ? p.confidence
                    : 'medium',
                sourcePage: typeof p.sourcePage === 'number' ? p.sourcePage : 1,
              };
            });
          if (aiRes.reportName) extracted.reportName = sanitizeText(aiRes.reportName, 80);
          if (aiRes.testDate) extracted.testDate = aiRes.testDate;
          if (aiRes.labName) extracted.labName = sanitizeText(aiRes.labName, 80);
        }
      }

      setProcessing(null);
      setDraft(extracted);
    } catch (err) {
      setProcessing(null);
      setUploadError(
        `Automatic extraction could not read this file (${err instanceof Error ? err.message : 'unknown error'}). You can add parameters manually.`
      );
      // Offer clean manual entry draft
      setDraft({
        reportName: sanitizeText(file.name.replace(/\.[^.]+$/, ''), 80) || 'Laboratory Report',
        reportCategory: 'General Blood Test',
        testDate: new Date().toISOString().slice(0, 10),
        labName: '',
        fileName: sanitizeText(file.name, 100),
        fileType: nameLow.endsWith('.pdf') ? 'PDF' : nameLow.endsWith('.png') ? 'PNG' : 'JPG',
        fileSizeBytes: file.size,
        extractionMethod: 'manual',
        rawTextSnippet: '',
        parameters: [],
      });
    }
  };

  const handleConfirmDraft = (verified: VerifiedMedicalReport) => {
    const next = [verified, ...reports];
    setReports(next);
    saveVerifiedReports(next);
    setDraft(null);
    setSelectedReportId(verified.id);
  };

  const handleDeleteReport = (id: string) => {
    const next = reports.filter((r) => r.id !== id);
    setReports(next);
    saveVerifiedReports(next);
    if (selectedReportId === id) setSelectedReportId(null);
  };

  const handleAnalyzeReport = async (report: VerifiedMedicalReport) => {
    if (analyzing) return;
    setAnalyzing(true);
    try {
      const compatibleHistory = historicalSeries.filter((s) =>
        report.parameters.some(
          (p) =>
            p.name.toLowerCase().trim() === s.name.toLowerCase().trim() &&
            (p.unit.toLowerCase().trim() || 'unitless') ===
              (s.unit.toLowerCase().trim() || 'unitless')
        )
      );
      const analysis: LabReportAnalysis = await aiAnalyzeLabReport(
        report,
        compatibleHistory
      );
      const next = reports.map((r) =>
        r.id === report.id ? { ...r, analysis } : r
      );
      setReports(next);
      saveVerifiedReports(next);
    } finally {
      setAnalyzing(false);
    }
  };

  const tooltipStyle: React.CSSProperties = {
    backgroundColor: isLight ? '#FFFFFF' : '#171B17',
    border: `1px solid ${isLight ? '#E5E9E1' : '#303830'}`,
    borderRadius: 10,
    color: isLight ? '#252A25' : '#F1F3ED',
    fontSize: 12,
  };

  return (
    <section aria-labelledby="my-health-records-heading" className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="my-health-records-heading"
            className="text-[20px] font-semibold tracking-tight text-[var(--h-text)]"
          >
            My Health Records
          </h2>
          <p className="text-[13px] text-[var(--h-muted)]">
            Your medical history, organised and understood.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--h-muted)]">
          <Lock className="h-3.5 w-3.5 text-[#789575]" />
          Private local storage • No public URLs
        </div>
      </div>

      {/* Report Dashboard KPI Row */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <MiniStat label="Uploaded Reports" value={`${reports.length}`} />
        <MiniStat
          label="Most Recent"
          value={latestReport ? formatDisplayDate(latestReport.testDate) : '—'}
        />
        <MiniStat label="Verified Parameters" value={`${totalParams}`} />
        <MiniStat
          label="Outside Stated Range"
          value={`${outOfRangeCount}`}
          sub="Not a diagnosis"
        />
      </div>

      {/* Upload Dropzone + Historical Parameter Chart */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Upload Zone */}
        <div className="health-card flex flex-col justify-between p-5 lg:col-span-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
            className={cn(
              'flex flex-1 flex-col items-center justify-center rounded-[12px] border-2 border-dashed p-6 text-center transition-colors',
              dragActive
                ? 'border-[#789575] bg-[#E5E8CE]/35'
                : 'border-[var(--h-border)] bg-[var(--h-surface-soft)]'
            )}
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#E5E8CE] text-[#252A25]">
              <Upload className="h-5 w-5" />
            </div>
            <p className="text-[14px] font-semibold text-[var(--h-text)]">
              Upload Laboratory Report
            </p>
            <p className="mt-1 max-w-xs text-[12px] text-[var(--h-muted)]">
              Drag &amp; drop PDF, JPG, or PNG (max 15 MB). CBC, Lipid, LFT, KFT, Thyroid, HbA1c, Vitamin D/B12 &amp; more.
            </p>

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="morrow-press inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#789575] px-4 text-[13px] font-medium text-white hover:bg-[#698566] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Browse Files
              </button>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    reportName: 'Manual Lab Entry',
                    reportCategory: 'Complete Blood Count (CBC)',
                    testDate: new Date().toISOString().slice(0, 10),
                    labName: '',
                    fileName: 'manual-entry',
                    fileType: 'PDF',
                    fileSizeBytes: 0,
                    extractionMethod: 'manual',
                    rawTextSnippet: '',
                    parameters: [
                      {
                        id: generateId('lp'),
                        name: '',
                        value: 0,
                        unit: '',
                        referenceMin: null,
                        referenceMax: null,
                        status: 'range_unavailable',
                        confidence: 'high',
                        sourcePage: 1,
                      },
                    ],
                  })
                }
                className="morrow-press inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[var(--h-border)] bg-[var(--h-card)] px-3 text-[12.5px] font-medium text-[var(--h-text)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Manual Entry
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = '';
              }}
              className="sr-only"
            />
          </div>

          {/* Consent Disclosure for External AI Extraction */}
          <label className="mt-3 flex items-start gap-2 text-[11.5px] text-[var(--h-muted)] cursor-pointer">
            <input
              type="checkbox"
              checked={allowAIExtract}
              onChange={(e) => setAllowAIExtract(e.target.checked)}
              className="mt-0.5 accent-[#789575]"
            />
            <span>
              Allow sending extracted text (no raw file) to server-configured AI to improve parameter extraction. Leave unchecked for 100% local regex/OCR parsing.
            </span>
          </label>

          {processing && (
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between text-[12px] text-[var(--h-text)]">
                <span>{processing.stage}</span>
                <span className="tabular-nums font-medium">{processing.pct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--h-surface-soft)]">
                <div
                  className="h-full rounded-full bg-[#789575] transition-[width] duration-200"
                  style={{ width: `${processing.pct}%` }}
                />
              </div>
            </div>
          )}

          {uploadError && (
            <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-[var(--h-border)] bg-[var(--h-surface-soft)] p-3 text-[12px] text-[var(--h-text)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#789575]" />
              <span>{uploadError}</span>
            </div>
          )}
        </div>

        {/* Historical Parameter Trend Chart */}
        <div className="health-card flex flex-col justify-between p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#789575]" />
              <div>
                <h3 className="text-[15.5px] font-semibold text-[var(--h-text)]">
                  Historical Parameter Tracking
                </h3>
                <p className="text-[11.5px] text-[var(--h-muted)]">
                  Compares verified results strictly across compatible units.
                </p>
              </div>
            </div>

            {historicalSeries.length > 0 && (
              <select
                aria-label="Select lab parameter to track"
                value={activeSeries?.key || ''}
                onChange={(e) => setSelectedParamKey(e.target.value)}
                className="h-8.5 rounded-[8px] border border-[var(--h-border)] bg-[var(--h-surface-soft)] px-2.5 text-[12.5px] text-[var(--h-text)] focus:border-[#789575] focus:outline-none cursor-pointer"
              >
                {historicalSeries.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.name} ({s.unit || 'unitless'}) • {s.points.length}
                  </option>
                ))}
              </select>
            )}
          </div>

          {!activeSeries ? (
            <div className="flex flex-1 items-center justify-center rounded-[12px] border border-dashed border-[var(--h-border)] bg-[var(--h-surface-soft)] px-4 py-12 text-center text-[13px] text-[var(--h-muted)]">
              Upload and verify at least one laboratory report to track parameters over time.
            </div>
          ) : (
            <div className="space-y-2">
              {activeSeries.hasUnitMismatch && (
                <p className="rounded-[8px] border border-[var(--h-border)] bg-[var(--h-surface-soft)] px-3 py-1.5 text-[11.5px] text-[var(--h-muted)]">
                  Note: Other reports contain {activeSeries.name} in a different unit; only compatible ({activeSeries.unit || 'unitless'}) points are plotted.
                </p>
              )}
              <div className="h-[195px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={activeSeries.points}
                    margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isLight ? '#ECEFE8' : '#283028'}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="testDate"
                      tick={{ fontSize: 11, fill: isLight ? '#747A73' : '#929B91' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: isLight ? '#747A73' : '#929B91' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: number) => `${val} ${activeSeries.unit}`}
                      contentStyle={tooltipStyle}
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      name={activeSeries.name}
                      stroke="#789575"
                      strokeWidth={2.2}
                      dot={{ r: 4, fill: '#789575' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Verified Upload History & AI Report Analyst */}
      {reports.length > 0 && (
        <div className="health-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[15.5px] font-semibold text-[var(--h-text)]">
              Verified Reports ({reports.length})
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {reports.map((rep) => {
              const flagged = rep.parameters.filter(
                (p) => p.status === 'below_range' || p.status === 'above_range'
              ).length;
              const isSelected = selectedReportId === rep.id;
              return (
                <div
                  key={rep.id}
                  onClick={() => setSelectedReportId(rep.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedReportId(rep.id);
                  }}
                  className={cn(
                    'rounded-[12px] border p-4 transition-colors cursor-pointer',
                    isSelected
                      ? 'border-[#789575] bg-[#E5E8CE]/30'
                      : 'border-[var(--h-border)] bg-[var(--h-surface-soft)] hover:border-[#789575]/60'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[var(--h-border)] bg-[var(--h-card)] text-[#789575]">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold text-[var(--h-text)]">
                          {rep.reportName}
                        </p>
                        <p className="text-[11px] text-[var(--h-muted)]">
                          {formatDisplayDate(rep.testDate)} • {rep.fileType}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteReport(rep.id);
                      }}
                      aria-label={`Delete report ${rep.reportName}`}
                      className="rounded-[6px] p-1 text-[var(--h-muted)] hover:bg-[var(--h-card)] hover:text-[var(--h-text)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded-[6px] border border-[var(--h-border)] bg-[var(--h-card)] px-2 py-0.5 text-[var(--h-text)]">
                      {rep.parameters.length} parameter(s)
                    </span>
                    {flagged > 0 ? (
                      <span className="rounded-[6px] bg-[#E5E8CE] px-2 py-0.5 font-medium text-[#252A25]">
                        {flagged} outside range
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--h-border)] bg-[var(--h-card)] px-2 py-0.5 text-[var(--h-muted)]">
                        <CheckCircle2 className="h-3 w-3 text-[#789575]" />
                        Verified
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Report Detail + AI Analyst */}
          {selectedReport && (
            <div className="mt-4 rounded-[12px] border border-[var(--h-border)] bg-[var(--h-surface-soft)] p-5 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="text-[16px] font-semibold text-[var(--h-text)]">
                    {selectedReport.reportName}
                  </h4>
                  <p className="text-[12px] text-[var(--h-muted)]">
                    {selectedReport.reportCategory} • {formatDisplayDate(selectedReport.testDate)}
                    {selectedReport.labName ? ` • ${selectedReport.labName}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 text-[11.5px] text-[var(--h-muted)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={analysisConsent}
                      onChange={(e) => setAnalysisConsent(e.target.checked)}
                      className="accent-[#789575]"
                    />
                    Confirm sending verified values to AI
                  </label>
                  <button
                    type="button"
                    disabled={!analysisConsent || analyzing}
                    onClick={() => handleAnalyzeReport(selectedReport)}
                    className="morrow-press inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#789575] px-4 text-[13px] font-medium text-white hover:bg-[#698566] disabled:opacity-45 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {analyzing ? 'Analysing...' : 'Analyse My Report'}
                  </button>
                </div>
              </div>

              {/* Verified Parameter Table */}
              <div className="overflow-x-auto rounded-[10px] border border-[var(--h-border)] bg-[var(--h-card)]">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="border-b border-[var(--h-border)] text-[11.5px] text-[var(--h-muted)]">
                    <tr>
                      <th className="px-3.5 py-2.5 font-medium">Parameter</th>
                      <th className="px-3.5 py-2.5 font-medium">Value</th>
                      <th className="px-3.5 py-2.5 font-medium">Reference Range</th>
                      <th className="px-3.5 py-2.5 font-medium">Status</th>
                      <th className="px-3.5 py-2.5 text-right font-medium">Page</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--h-border)]">
                    {selectedReport.parameters.map((p) => (
                      <tr key={p.id}>
                        <td className="px-3.5 py-2 font-medium text-[var(--h-text)]">
                          {p.name}
                        </td>
                        <td className="px-3.5 py-2 font-semibold text-[var(--h-text)] tabular-nums">
                          {p.value} {p.unit}
                        </td>
                        <td className="px-3.5 py-2 text-[var(--h-muted)] tabular-nums">
                          {p.referenceMin !== null || p.referenceMax !== null
                            ? `${p.referenceMin ?? '—'} – ${p.referenceMax ?? '—'} ${p.unit}`
                            : 'Unavailable'}
                        </td>
                        <td className="px-3.5 py-2">
                          <span
                            className={cn(
                              'inline-flex rounded-[6px] px-2 py-0.5 text-[11px] font-medium',
                              p.status === 'within_range'
                                ? 'bg-[#789575]/18 text-[#587255]'
                                : p.status === 'range_unavailable'
                                  ? 'bg-[var(--h-surface-soft)] text-[var(--h-muted)] border border-[var(--h-border)]'
                                  : 'bg-[#E5E8CE] text-[#252A25]'
                            )}
                          >
                            {p.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-3.5 py-2 text-right text-[var(--h-muted)] tabular-nums">
                          p.{p.sourcePage}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* AI Analysis Result */}
              {selectedReport.analysis && (
                <div className="space-y-3 rounded-[12px] border border-[#789575]/40 bg-[var(--h-card)] p-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#789575]" />
                    <h5 className="text-[14px] font-semibold text-[var(--h-text)]">
                      AI Report Analysis
                    </h5>
                  </div>
                  <p className="text-[13px] leading-relaxed text-[var(--h-text)]">
                    {selectedReport.analysis.summary}
                  </p>

                  {selectedReport.analysis.outOfRangeNotes.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[12px] font-semibold text-[var(--h-text)]">
                        Values Outside Stated Ranges
                      </p>
                      <ul className="space-y-1 text-[12px] text-[var(--h-muted)]">
                        {selectedReport.analysis.outOfRangeNotes.map((n, i) => (
                          <li key={i}>• {n}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedReport.analysis.notableChanges.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[12px] font-semibold text-[var(--h-text)]">
                        Historical Changes
                      </p>
                      <ul className="space-y-1 text-[12px] text-[var(--h-muted)]">
                        {selectedReport.analysis.notableChanges.map((n, i) => (
                          <li key={i}>• {n}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedReport.analysis.explanations.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[12px] font-semibold text-[var(--h-text)]">
                        Plain-Language Glossary
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {selectedReport.analysis.explanations.map((ex, i) => (
                          <div
                            key={i}
                            className="rounded-[8px] border border-[var(--h-border)] bg-[var(--h-surface-soft)] p-2.5 text-[11.5px]"
                          >
                            <p className="font-semibold text-[var(--h-text)]">
                              {ex.parameter}
                            </p>
                            <p className="mt-0.5 text-[var(--h-muted)]">{ex.meaning}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedReport.analysis.doctorQuestions.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[12px] font-semibold text-[var(--h-text)]">
                        Questions to Discuss With Your Doctor
                      </p>
                      <ul className="space-y-1 text-[12px] text-[var(--h-muted)]">
                        {selectedReport.analysis.doctorQuestions.map((q, i) => (
                          <li key={i}>• {q}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p className="border-t border-[var(--h-border)] pt-2.5 text-[11px] italic text-[var(--h-muted)]">
                    {selectedReport.analysis.disclaimer}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mandatory Human Verification Modal */}
      {draft && (
        <VerificationModal
          draft={draft}
          onClose={() => setDraft(null)}
          onConfirm={handleConfirmDraft}
        />
      )}
    </section>
  );
}

function MiniStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="health-card p-4">
      <p className="text-[12px] font-medium text-[var(--h-muted)]">{label}</p>
      <p className="mt-1.5 text-[20px] font-semibold tracking-tight text-[var(--h-text)] tabular-nums">
        {value}
      </p>
      {sub && <p className="mt-0.5 text-[11px] text-[var(--h-muted)]">{sub}</p>}
    </div>
  );
}

function VerificationModal({
  draft,
  onClose,
  onConfirm,
}: {
  draft: DraftExtractedReport;
  onClose: () => void;
  onConfirm: (report: VerifiedMedicalReport) => void;
}) {
  const [reportName, setReportName] = React.useState(draft.reportName);
  const [reportCategory, setReportCategory] = React.useState(draft.reportCategory);
  const [testDate, setTestDate] = React.useState(draft.testDate);
  const [labName, setLabName] = React.useState(draft.labName);
  const [params, setParams] = React.useState<LabParameter[]>(draft.parameters);

  const updateParam = (id: string, patch: Partial<LabParameter>) => {
    setParams((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, ...patch };
        next.status = computeParamStatus(next.value, next.referenceMin, next.referenceMax);
        return next;
      })
    );
  };

  const addEmptyRow = () => {
    setParams((prev) => [
      ...prev,
      {
        id: generateId('lp'),
        name: '',
        value: 0,
        unit: '',
        referenceMin: null,
        referenceMax: null,
        status: 'range_unavailable',
        confidence: 'high',
        sourcePage: 1,
      },
    ]);
  };

  const removeRow = (id: string) => {
    setParams((prev) => prev.filter((p) => p.id !== id));
  };

  const handleSave = () => {
    const cleanParams = params
      .filter((p) => p.name.trim().length > 0 && !Number.isNaN(p.value))
      .map((p) => ({
        ...p,
        name: sanitizeText(p.name, 60),
        unit: sanitizeText(p.unit, 20),
        status: computeParamStatus(p.value, p.referenceMin, p.referenceMax),
      }));

    if (cleanParams.length === 0) return;

    onConfirm({
      id: generateId('medrep'),
      reportName: sanitizeText(reportName, 80) || reportCategory,
      reportCategory,
      testDate,
      labName: sanitizeText(labName, 80) || undefined,
      fileName: draft.fileName,
      fileType: draft.fileType,
      fileSizeBytes: draft.fileSizeBytes,
      uploadedAt: new Date().toISOString(),
      extractionMethod: draft.extractionMethod,
      parameters: cleanParams,
      previewDataUrl: draft.previewDataUrl,
    });
  };

  const validCount = params.filter((p) => p.name.trim().length > 0).length;

  return (
    <Modal
      open
      onClose={onClose}
      title="Verify Extracted Lab Results"
      description={`Extracted via ${draft.extractionMethod.toUpperCase()}. Review, correct, or reject values before saving.`}
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label>Report Name</Label>
            <Input value={reportName} onChange={(e) => setReportName(e.target.value)} />
          </div>
          <div>
            <Label>Category</Label>
            <Select
              value={reportCategory}
              onChange={(e) => setReportCategory(e.target.value)}
            >
              {REPORT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Test Date</Label>
            <Input
              type="date"
              value={testDate}
              onChange={(e) => setTestDate(e.target.value)}
            />
          </div>
          <div>
            <Label>Lab Name (optional)</Label>
            <Input value={labName} onChange={(e) => setLabName(e.target.value)} />
          </div>
        </div>

        {draft.previewDataUrl && (
          <div className="rounded-[10px] border border-[#303830] bg-[#171B17] p-2">
            <img
              src={draft.previewDataUrl}
              alt="Uploaded report preview"
              className="mx-auto max-h-40 rounded-[6px] object-contain"
            />
          </div>
        )}

        {params.length === 0 && (
          <div className="rounded-[10px] border border-[#303830] bg-[#171B17] p-4 text-[13px] text-[#9EA79D]">
            No parameters could be automatically extracted from this document. Click &ldquo;Add Parameter&rdquo; below to record values manually.
          </div>
        )}

        <div className="max-h-72 overflow-auto rounded-[10px] border border-[#303830]">
          <table className="w-full text-left text-[12px]">
            <thead className="sticky top-0 border-b border-[#303830] bg-[#171B17] text-[#9EA79D]">
              <tr>
                <th className="px-2.5 py-2 font-medium">Parameter</th>
                <th className="px-2.5 py-2 font-medium w-24">Value</th>
                <th className="px-2.5 py-2 font-medium w-24">Unit</th>
                <th className="px-2.5 py-2 font-medium w-20">Ref Min</th>
                <th className="px-2.5 py-2 font-medium w-20">Ref Max</th>
                <th className="px-2.5 py-2 font-medium">Conf.</th>
                <th className="px-2.5 py-2 text-right font-medium w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#303830] bg-[#1C221D]">
              {params.map((p) => (
                <tr key={p.id}>
                  <td className="p-1.5">
                    <Input
                      value={p.name}
                      onChange={(e) => updateParam(p.id, { name: e.target.value })}
                      placeholder="e.g. Hemoglobin"
                      className="h-8 text-[12px]"
                    />
                  </td>
                  <td className="p-1.5">
                    <Input
                      type="number"
                      step="0.01"
                      value={p.value}
                      onChange={(e) =>
                        updateParam(p.id, { value: Number(e.target.value) })
                      }
                      className="h-8 text-[12px]"
                    />
                  </td>
                  <td className="p-1.5">
                    <Input
                      value={p.unit}
                      onChange={(e) => updateParam(p.id, { unit: e.target.value })}
                      placeholder="g/dL"
                      className="h-8 text-[12px]"
                    />
                  </td>
                  <td className="p-1.5">
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="—"
                      value={p.referenceMin ?? ''}
                      onChange={(e) =>
                        updateParam(p.id, {
                          referenceMin: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="h-8 text-[12px]"
                    />
                  </td>
                  <td className="p-1.5">
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="—"
                      value={p.referenceMax ?? ''}
                      onChange={(e) =>
                        updateParam(p.id, {
                          referenceMax: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="h-8 text-[12px]"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <span
                      className={cn(
                        'inline-flex rounded-[6px] px-1.5 py-0.5 text-[10.5px] font-medium',
                        p.confidence === 'high'
                          ? 'bg-[#789575]/25 text-[#E5E8CE]'
                          : 'bg-[#242C24] text-[#9EA79D]'
                      )}
                    >
                      {p.confidence === 'low' ? 'review' : p.confidence}
                    </span>
                  </td>
                  <td className="p-1.5 text-right">
                    <button
                      type="button"
                      onClick={() => removeRow(p.id)}
                      aria-label={`Remove ${p.name}`}
                      className="p-1 text-[#9EA79D] hover:text-[#F1F3ED] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={addEmptyRow}>
            <Plus className="h-3.5 w-3.5" />
            Add Parameter
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button disabled={validCount === 0} onClick={handleSave}>
              Confirm &amp; Save Verified ({validCount})
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
