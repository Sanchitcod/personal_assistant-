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

export async function fetchBackendStatus(): Promise<BackendHealthStatus> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error('Health check failed');
    return await res.json();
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
  referenceDate?: string
): Promise<{ insights: AIInsight[]; sourceMode: string }> {
  const context = buildAIContextSummary(dataset, filter, referenceDate);
  const localFallback = generateDeterministicInsights(dataset, filter, referenceDate);

  try {
    const res = await fetch('/api/ai/insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context }),
    });
    if (!res.ok) throw new Error('Insights request failed');
    const data = await res.json();
    if (Array.isArray(data.insights) && data.insights.length > 0) {
      return {
        insights: hydrateEvidenceRefs(data.insights, context.evidenceIndex),
        sourceMode: data.sourceMode || 'gemini',
      };
    }
  } catch {
    // Silent fallback to local deterministic insights
  }

  return { insights: localFallback, sourceMode: 'local-analytical' };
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
    // Client-side offline fallback if Express server isn't running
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
  year: string
): Promise<YearInReviewReport> {
  const filter: DateRangeFilter = {
    period: 'custom',
    startDate: `${year}-01-01`,
    endDate: `${year}-12-31`,
  };
  const context = buildAIContextSummary(dataset, filter, `${year}-12-31`);
  const map = new Map(context.evidenceIndex.map((e) => [e.id, e]));

  try {
    const res = await fetch('/api/ai/year-in-review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context, year }),
    });
    if (!res.ok) throw new Error('Year in Review failed');
    const data = await res.json();
    return {
      ...data,
      chapters: (data.chapters || []).map((ch: YearInReviewChapter) => ({
        ...ch,
        evidenceRefs: (ch.evidenceIds || [])
          .map((id) => map.get(id))
          .filter((x): x is EvidenceRef => Boolean(x)),
      })),
    };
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
