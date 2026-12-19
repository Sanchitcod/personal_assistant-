import type {
  AIChatMessage,
  AIInsight,
  AppDataset,
  DateRangeFilter,
  EvidenceRef,
} from '@/types/domain';
import type {
  LabParameter,
  LabReportAnalysis,
  VerifiedMedicalReport,
} from '@/types/healthRecords';
import type { HistoricalParamSeries } from '@/utils/labParser';
import {
  buildAIContextSummary,
  generateDeterministicInsights,
} from '@/utils/analytics';

export interface BackendHealthStatus {
  ok: boolean;
  aiMode: 'gemini' | 'openai' | 'local-analytical';
  model: string;
}

/* ---------------- Lightweight In-Memory + Session AI Cache ---------------- */
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const memoryCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

function simpleHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * Generates a privacy-safe, deterministic fingerprint of the dataset without
 * embedding sensitive descriptions, medical text, or amounts in the cache key.
 */
export function buildDatasetFingerprint(
  dataset: AppDataset,
  scopeKey: string
): string {
  const txSum = dataset.transactions.reduce((acc, t) => acc + t.amount, 0);
  const txLatest = dataset.transactions.reduce(
    (max, t) => (t.date > max ? t.date : max),
    ''
  );
  const hrLatest = dataset.healthRecords.reduce(
    (max, h) => (h.date > max ? h.date : max),
    ''
  );
  const hrWeightSum = dataset.healthRecords.reduce(
    (acc, h) => acc + (h.weightKg ?? 0),
    0
  );
  const raw = [
    scopeKey,
    dataset.settings.currency,
    dataset.transactions.length,
    txSum.toFixed(2),
    txLatest,
    dataset.healthRecords.length,
    hrWeightSum.toFixed(1),
    hrLatest,
    dataset.goals.length,
    dataset.settings.dailyProteinTarget,
    dataset.settings.dailySleepTarget,
  ].join('|');
  return `morrow_ai_${simpleHash(raw)}`;
}

function readCache<T>(key: string): T | null {
  const now = Date.now();
  const mem = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (mem && mem.expiresAt > now) return mem.value;
  if (mem) memoryCache.delete(key);

  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const raw = window.sessionStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CacheEntry<T>;
      if (parsed && parsed.expiresAt > now) {
        memoryCache.set(key, parsed);
        return parsed.value;
      }
      window.sessionStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
  return null;
}

function writeCache<T>(key: string, value: T, ttlMs = CACHE_TTL_MS): void {
  const entry: CacheEntry<T> = { value, expiresAt: Date.now() + ttlMs };
  memoryCache.set(key, entry);
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(key, JSON.stringify(entry));
    } catch {
      // ignore quota errors
    }
  }
}

export function clearAICache(): void {
  memoryCache.clear();
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
        const k = window.sessionStorage.key(i);
        if (k && k.startsWith('morrow_ai_')) {
          window.sessionStorage.removeItem(k);
        }
      }
    } catch {
      // ignore
    }
  }
}

let cachedStatus: BackendHealthStatus | null = null;

export async function fetchBackendStatus(): Promise<BackendHealthStatus> {
  if (cachedStatus) return cachedStatus;
  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error('Health check failed');
    const data: BackendHealthStatus = await res.json();
    cachedStatus = data;
    return data;
  } catch {
    return { ok: false, aiMode: 'local-analytical', model: 'offline-local' };
  }
}

function hydrateEvidenceRefs(
  insights: AIInsight[],
  evidenceIndex: EvidenceRef[]
): AIInsight[] {
  const map = new Map(evidenceIndex.map((e) => [e.id, e]));
  return insights.map((ins) => ({
    ...ins,
    evidenceRefs: ins.evidenceIds
      .map((id) => map.get(id))
      .filter((x): x is EvidenceRef => Boolean(x)),
  }));
}

export async function fetchDashboardInsights(
  dataset: AppDataset,
  filter: DateRangeFilter,
  referenceDate?: string,
  options?: { forceRefresh?: boolean }
): Promise<{ insights: AIInsight[]; sourceMode: string; fromCache?: boolean }> {
  const scopeKey = `dash:${filter.period}:${filter.startDate || ''}:${filter.endDate || ''}`;
  const cacheKey = buildDatasetFingerprint(dataset, scopeKey);

  if (!options?.forceRefresh) {
    const cached = readCache<{ insights: AIInsight[]; sourceMode: string }>(cacheKey);
    if (cached) return { ...cached, fromCache: true };

    const pending = inFlightRequests.get(cacheKey);
    if (pending) return (await pending) as { insights: AIInsight[]; sourceMode: string };
  }

  const context = buildAIContextSummary(dataset, filter, referenceDate);
  const localFallback = generateDeterministicInsights(dataset, filter, referenceDate);

  const reqPromise = (async () => {
    try {
      const res = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context }),
      });
      if (!res.ok) throw new Error('Insights request failed');
      const data = await res.json();
      if (Array.isArray(data.insights) && data.insights.length > 0) {
        const result = {
          insights: hydrateEvidenceRefs(data.insights, context.evidenceIndex),
          sourceMode: data.sourceMode || 'gemini',
        };
        writeCache(cacheKey, result);
        return result;
      }
    } catch {
      // Do not cache failed responses
    }
    return { insights: localFallback, sourceMode: 'local-analytical' };
  })();

  inFlightRequests.set(cacheKey, reqPromise);
  try {
    return await reqPromise;
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}

export async function askAIAssistant(
  question: string,
  dataset: AppDataset,
  filter: DateRangeFilter,
  history: AIChatMessage[],
  challengeInsight?: AIInsight,
  referenceDate?: string
): Promise<{ reply: string; insight: AIInsight; sourceMode: string }> {
  const context = buildAIContextSummary(dataset, filter, referenceDate);
  const compactHistory = history.slice(-6).map((m) => ({
    role: m.role,
    content: m.content.slice(0, 400),
  }));

  try {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        context,
        history: compactHistory,
        challengeInsight: challengeInsight || null,
      }),
    });
    if (!res.ok) throw new Error('AI chat failed');
    const data = await res.json();
    const [hydrated] = hydrateEvidenceRefs([data.insight], context.evidenceIndex);
    return {
      reply: data.reply,
      insight: hydrated,
      sourceMode: data.sourceMode || 'local-analytical',
    };
  } catch {
    const localInsights = generateDeterministicInsights(dataset, filter, referenceDate);
    const fallbackInsight: AIInsight = localInsights[0] || {
      id: `local_${Date.now()}`,
      domain: 'cross-domain',
      title: 'Local summary',
      observation: 'AI server is unreachable; displaying deterministic local metrics.',
      supportingData: [`Period: ${context.periodLabel}`],
      dateRange: context.periodLabel,
      reasoning: 'Computed locally in browser.',
      confidence: 'medium',
      limitations: 'Start the backend server (`npm run dev`) for full AI synthesis.',
      evidenceIds: [],
      evidenceRefs: [],
      sourceMode: 'local-analytical',
    };
    return {
      reply: fallbackInsight.observation,
      insight: fallbackInsight,
      sourceMode: 'local-analytical',
    };
  }
}

export interface YearInReviewChapter {
  title: string;
  domain: 'finance' | 'health' | 'cross-domain';
  summary: string;
  evidenceIds: string[];
  evidenceRefs?: EvidenceRef[];
  confidence: 'high' | 'medium' | 'low';
}

export interface YearInReviewReport {
  headline: string;
  narrative: string;
  chapters: YearInReviewChapter[];
  recommendations: string[];
  sourceMode: string;
}

export async function generateYearInReview(
  dataset: AppDataset,
  year: string,
  options?: { forceRefresh?: boolean }
): Promise<YearInReviewReport> {
  const cacheKey = buildDatasetFingerprint(dataset, `yir:${year}`);

  if (!options?.forceRefresh) {
    const cached = readCache<YearInReviewReport>(cacheKey);
    if (cached) return cached;

    const pending = inFlightRequests.get(cacheKey);
    if (pending) return (await pending) as YearInReviewReport;
  }

  const filter: DateRangeFilter = {
    period: 'custom',
    startDate: `${year}-01-01`,
    endDate: `${year}-12-31`,
  };
  const context = buildAIContextSummary(dataset, filter, `${year}-12-31`);
  const map = new Map(context.evidenceIndex.map((e) => [e.id, e]));

  const reqPromise = (async (): Promise<YearInReviewReport> => {
    try {
      const res = await fetch('/api/ai/year-in-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context, year }),
      });
      if (!res.ok) throw new Error('Year in Review failed');
      const data = await res.json();
      const report: YearInReviewReport = {
        ...data,
        chapters: (data.chapters || []).map((ch: YearInReviewChapter) => ({
          ...ch,
          evidenceRefs: (ch.evidenceIds || [])
            .map((id) => map.get(id))
            .filter((x): x is EvidenceRef => Boolean(x)),
        })),
      };
      writeCache(cacheKey, report);
      return report;
    } catch {
      return {
        headline: `${year} Personal Intelligence Reflection`,
        narrative: `In ${year}, you logged ${context.finance.transactionCount} financial transactions (${context.finance.savingsRate}% savings rate) and ${context.health.recordCount} health check-ins (${context.health.workoutSessions} active workouts).`,
        chapters: [],
        recommendations: [
          'Start the backend server (`npm run dev`) to generate AI-synthesized annual chapters.',
        ],
        sourceMode: 'local-analytical',
      };
    }
  })();

  inFlightRequests.set(cacheKey, reqPromise);
  try {
    return await reqPromise;
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}

export async function aiExtractLabParameters(
  rawText: string,
  fileName: string
): Promise<{
  reportName?: string;
  testDate?: string | null;
  labName?: string | null;
  parameters: Partial<LabParameter>[] | null;
  sourceMode: string;
}> {
  try {
    const res = await fetch('/api/ai/extract-lab-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawText, fileName }),
    });
    if (!res.ok) throw new Error('Extraction request failed');
    return await res.json();
  } catch {
    return { parameters: null, sourceMode: 'local-analytical' };
  }
}

export async function aiAnalyzeLabReport(
  report: VerifiedMedicalReport,
  history: HistoricalParamSeries[]
): Promise<LabReportAnalysis> {
  try {
    const res = await fetch('/api/ai/analyze-lab-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ report, history }),
    });
    if (!res.ok) throw new Error('Analysis request failed');
    return await res.json();
  } catch {
    const outOfRange = report.parameters.filter(
      (p) => p.status === 'below_range' || p.status === 'above_range'
    );
    return {
      summary: `Verified report "${report.reportName}" (${report.testDate}) contains ${report.parameters.length} parameter(s) with ${outOfRange.length} outside stated lab ranges.`,
      explanations: [],
      outOfRangeNotes: outOfRange.map(
        (p) =>
          `${p.name}: ${p.value} ${p.unit} (stated range: ${p.referenceMin ?? '—'}–${p.referenceMax ?? '—'} ${p.unit}).`
      ),
      notableChanges: [],
      doctorQuestions: [
        'Could we review these verified lab results together in the context of my health history?',
      ],
      disclaimer:
        'Educational summary only — not a medical diagnosis or treatment recommendation.',
      sourceMode: 'local-analytical',
      analyzedAt: new Date().toISOString(),
    };
  }
}
