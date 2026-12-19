import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Check,
  Copy,
  EyeOff,
  FileText,
  RefreshCw,
  Shield,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Select,
} from '@/components/ui/primitives';
import { formatCompactCurrency, formatCurrency } from '@/lib/utils';
import {
  generateYearInReview,
  type YearInReviewReport,
} from '@/services/aiClient';
import type { AppDataset } from '@/types/domain';
import {
  computeCategoryBreakdown,
  computeFinanceSummary,
  computeHealthSummary,
  computeMonthlyFinanceSeries,
  computeMonthlyHealthSeries,
} from '@/utils/analytics';

interface YearInReviewPageProps {
  dataset: AppDataset;
}

export function YearInReviewPage({ dataset }: YearInReviewPageProps) {
  const availableYears = React.useMemo(() => {
    const years = new Set<string>();
    dataset.transactions.forEach((t) => years.add(t.date.slice(0, 4)));
    dataset.healthRecords.forEach((h) => years.add(h.date.slice(0, 4)));
    if (years.size === 0) years.add('2026');
    return Array.from(years).sort().reverse();
  }, [dataset]);

  const [selectedYear, setSelectedYear] = React.useState(availableYears[0] || '2026');

  // Privacy Controls
  const [includeFinance, setIncludeFinance] = React.useState(true);
  const [includeHealth, setIncludeHealth] = React.useState(true);
  const [excludedCategories, setExcludedCategories] = React.useState<string[]>([]);
  const [excludedRecordIds, setExcludedRecordIds] = React.useState<string[]>([]);
  const [privacyOpen, setPrivacyOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const copyTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Filtered dataset honoring year + privacy controls
  const scopedDataset = React.useMemo<AppDataset>(() => {
    const txs = includeFinance
      ? dataset.transactions.filter(
          (t) =>
            t.date.startsWith(selectedYear) &&
            !excludedCategories.includes(t.category) &&
            !excludedRecordIds.includes(t.id)
        )
      : [];
    const hrs = includeHealth
      ? dataset.healthRecords.filter(
          (h) => h.date.startsWith(selectedYear) && !excludedRecordIds.includes(h.id)
        )
      : [];
    return {
      ...dataset,
      transactions: txs,
      healthRecords: hrs,
    };
  }, [
    dataset,
    selectedYear,
    includeFinance,
    includeHealth,
    excludedCategories,
    excludedRecordIds,
  ]);

  const yearCategories = React.useMemo(() => {
    const set = new Set<string>();
    dataset.transactions
      .filter((t) => t.date.startsWith(selectedYear))
      .forEach((t) => set.add(t.category));
    return Array.from(set).sort();
  }, [dataset.transactions, selectedYear]);

  const finSummary = React.useMemo(
    () => computeFinanceSummary(scopedDataset.transactions),
    [scopedDataset.transactions]
  );
  const monthlyFinance = React.useMemo(
    () => computeMonthlyFinanceSeries(scopedDataset.transactions),
    [scopedDataset.transactions]
  );
  const topCategories = React.useMemo(
    () => computeCategoryBreakdown(scopedDataset.transactions).slice(0, 5),
    [scopedDataset.transactions]
  );
  const healthSummary = React.useMemo(
    () => computeHealthSummary(scopedDataset.healthRecords, dataset.settings),
    [scopedDataset.healthRecords, dataset.settings]
  );
  const monthlyHealth = React.useMemo(
    () => computeMonthlyHealthSeries(scopedDataset.healthRecords),
    [scopedDataset.healthRecords]
  );

  const [report, setReport] = React.useState<YearInReviewReport | null>(null);
  const [loadingReport, setLoadingReport] = React.useState(false);

  const loadReport = React.useCallback(async () => {
    setLoadingReport(true);
    try {
      const res = await generateYearInReview(scopedDataset, selectedYear);
      setReport(res);
    } finally {
      setLoadingReport(false);
    }
  }, [scopedDataset, selectedYear]);

  React.useEffect(() => {
    loadReport();
  }, [loadReport]);

  const toggleCategory = (cat: string) => {
    setExcludedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const toggleRecord = (id: string) => {
    setExcludedRecordIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCopyShareable = async () => {
    const lines: string[] = [
      `# ${report?.headline || `${selectedYear} Year in Review`}`,
      '',
      report?.narrative || '',
      '',
    ];
    if (includeFinance) {
      lines.push(
        `## Finance (${selectedYear})`,
        `- Total Income: ${formatCurrency(finSummary.totalIncome, dataset.settings.currency)}`,
        `- Total Expenses: ${formatCurrency(finSummary.totalExpenses, dataset.settings.currency)}`,
        `- Net Savings: ${formatCurrency(finSummary.netSavings, dataset.settings.currency)} (${finSummary.savingsRate}%)`,
        ''
      );
    }
    if (includeHealth) {
      lines.push(
        `## Health (${selectedYear})`,
        `- Weight Shift: ${healthSummary.weightDeltaKg !== null ? `${healthSummary.weightDeltaKg > 0 ? '+' : ''}${healthSummary.weightDeltaKg} kg` : 'N/A'}`,
        `- Workouts Logged: ${healthSummary.workoutSessions}`,
        `- Avg Sleep: ${healthSummary.avgSleepHours ?? '—'} hrs`,
        `- Avg Protein: ${healthSummary.avgProteinG ?? '—'} g/day`,
        ''
      );
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure in restricted browsers
    }
  };

  const hasAnyData =
    scopedDataset.transactions.length > 0 || scopedDataset.healthRecords.length > 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <Badge variant="pale">Annual Synthesis</Badge>
          <h1 className="mt-1.5 text-[28px] font-semibold tracking-tight text-[#F1F3ED]">
            Year in Review
          </h1>
          <p className="mt-1 text-[14px] text-[#9EA79D]">
            Annual reflection across savings progression, spending shifts, physical consistency,
            and lifestyle patterns—with granular privacy exclusions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Select year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="w-[110px] text-[13px]"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setPrivacyOpen((prev) => !prev)}
          >
            <Shield className="h-3.5 w-3.5 text-[#789575]" />
            Privacy Controls
          </Button>

          <Button variant="secondary" size="sm" onClick={handleCopyShareable}>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied Summary' : 'Copy Shareable Report'}
          </Button>
        </div>
      </div>

      {/* Privacy Controls Drawer */}
      {privacyOpen && (
        <Card className="border-[#789575]/40 bg-[#171B17] p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#F1F3ED]">
                <EyeOff className="h-4 w-4 text-[#789575]" />
                Shareable Report Privacy Controls
              </h2>
              <p className="mt-0.5 text-[12px] text-[#9EA79D]">
                Exclude entire domains, categories, or individual records before generating or sharing
                your Year in Review.
              </p>
            </div>
            {(excludedCategories.length > 0 ||
              excludedRecordIds.length > 0 ||
              !includeFinance ||
              !includeHealth) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIncludeFinance(true);
                  setIncludeHealth(true);
                  setExcludedCategories([]);
                  setExcludedRecordIds([]);
                }}
              >
                Reset exclusions
              </Button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-2 rounded-[12px] border border-[#303830] bg-[#1C221D] p-3.5">
              <p className="text-[12px] font-semibold text-[#F1F3ED]">Sections Included</p>
              <label className="flex items-center gap-2 text-[13px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeFinance}
                  onChange={(e) => setIncludeFinance(e.target.checked)}
                  className="accent-[#789575]"
                />
                Include Finance Section
              </label>
              <label className="flex items-center gap-2 text-[13px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeHealth}
                  onChange={(e) => setIncludeHealth(e.target.checked)}
                  className="accent-[#789575]"
                />
                Include Health Section
              </label>
            </div>

            <div className="space-y-2 rounded-[12px] border border-[#303830] bg-[#1C221D] p-3.5">
              <p className="text-[12px] font-semibold text-[#F1F3ED]">
                Exclude Financial Categories
              </p>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                {yearCategories.map((cat) => {
                  const excluded = excludedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`rounded-[8px] border px-2 py-1 text-[11px] cursor-pointer ${
                        excluded
                          ? 'border-[#747A73] bg-[#171B17] text-[#9EA79D] line-through'
                          : 'border-[#303830] bg-[#242C24] text-[#F1F3ED]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 rounded-[12px] border border-[#303830] bg-[#1C221D] p-3.5">
              <p className="text-[12px] font-semibold text-[#F1F3ED]">
                Exclude Specific Records ({excludedRecordIds.length} excluded)
              </p>
              <div className="max-h-28 space-y-1 overflow-y-auto text-[11px]">
                {dataset.transactions
                  .filter((t) => t.date.startsWith(selectedYear))
                  .slice(0, 12)
                  .map((t) => (
                    <label
                      key={t.id}
                      className="flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <input
                          type="checkbox"
                          checked={!excludedRecordIds.includes(t.id)}
                          onChange={() => toggleRecord(t.id)}
                          className="accent-[#789575]"
                        />
                        <span className="truncate">{t.description}</span>
                      </span>
                      <span className="shrink-0 text-[#9EA79D]">{t.date.slice(5)}</span>
                    </label>
                  ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {!hasAnyData ? (
        <EmptyState
          icon={<Sparkles className="h-5 w-5" />}
          title={`No records included for ${selectedYear}`}
          description="Add records for this year or adjust your Privacy Controls above to build your annual report."
        />
      ) : (
        <>
          {/* Narrative AI Synthesis */}
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#789575]" />
                <h2 className="text-[20px] font-semibold text-[#F1F3ED]">
                  {report?.headline || `${selectedYear} Personal Intelligence Reflection`}
                </h2>
              </div>
              <Button variant="ghost" size="sm" onClick={loadReport} disabled={loadingReport}>
                <RefreshCw className={`h-3.5 w-3.5 ${loadingReport ? 'animate-spin' : ''}`} />
                Regenerate Narrative
              </Button>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-[#F1F3ED]">
              {report?.narrative}
            </p>

            {report?.chapters && report.chapters.length > 0 && (
              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
                {report.chapters.map((ch, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col justify-between rounded-[12px] border border-[#303830] bg-[#171B17] p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="pale">{ch.domain}</Badge>
                        <Badge variant="outline">{ch.confidence}</Badge>
                      </div>
                      <h3 className="mt-2.5 text-[15px] font-semibold text-[#F1F3ED]">
                        {ch.title}
                      </h3>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-[#9EA79D]">
                        {ch.summary}
                      </p>
                    </div>
                    {ch.evidenceRefs && ch.evidenceRefs.length > 0 && (
                      <div className="mt-3 border-t border-[#303830] pt-2.5 space-y-1">
                        <p className="text-[11px] font-semibold text-[#F1F3ED]">Evidence:</p>
                        {ch.evidenceRefs.map((ref) => (
                          <div
                            key={ref.id}
                            className="flex items-center justify-between gap-2 text-[11px] text-[#9EA79D]"
                          >
                            <span className="flex items-center gap-1 truncate">
                              <FileText className="h-3 w-3 shrink-0 text-[#789575]" />
                              <span className="truncate">{ref.label}</span>
                            </span>
                            <span className="shrink-0 font-medium text-[#F1F3ED]">
                              {ref.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {report?.recommendations && report.recommendations.length > 0 && (
              <div className="mt-5 rounded-[12px] border border-[#303830] bg-[#242C24]/80 p-4">
                <p className="text-[13px] font-semibold text-[#F1F3ED]">
                  Focus Points for Next Year
                </p>
                <ul className="mt-2 space-y-1.5 text-[13px] text-[#F1F3ED]">
                  {report.recommendations.map((rec, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#789575]" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          {/* Annual Deterministic Breakdown */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {includeFinance && (
              <Card>
                <CardHeader>
                  <CardTitle>{selectedYear} Financial Progression</CardTitle>
                  <CardDescription>
                    Income: {formatCurrency(finSummary.totalIncome, dataset.settings.currency)} •
                    Expenses: {formatCurrency(finSummary.totalExpenses, dataset.settings.currency)}{' '}
                    • Net Savings: {formatCurrency(finSummary.netSavings, dataset.settings.currency)}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={monthlyFinance} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#283028" vertical={false} />
                        <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#9EA79D' }} axisLine={false} tickLine={false} />
                        <YAxis
                          tickFormatter={(v) => formatCompactCurrency(v, dataset.settings.currency)}
                          tick={{ fontSize: 11, fill: '#9EA79D' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          formatter={(val: number) =>
                            formatCurrency(val, dataset.settings.currency)
                          }
                          contentStyle={{ borderRadius: 8, backgroundColor: '#171B17', borderColor: '#303830', color: '#F1F3ED', fontSize: 12 }}
                        />
                        <Area
                          type="monotone"
                          dataKey="savings"
                          name="Monthly Savings"
                          stroke="#789575"
                          fill="#789575"
                          fillOpacity={0.24}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  {topCategories.length > 0 && (
                    <div className="space-y-1.5 text-[12px]">
                      <p className="font-semibold text-[#F1F3ED]">Top Spending Categories</p>
                      {topCategories.map((c) => (
                        <div key={c.category} className="flex justify-between text-[#9EA79D]">
                          <span>{c.category}</span>
                          <span className="font-medium text-[#F1F3ED]">
                            {formatCurrency(c.amount, dataset.settings.currency)} ({c.percentage}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {includeHealth && (
              <Card>
                <CardHeader>
                  <CardTitle>{selectedYear} Health &amp; Consistency</CardTitle>
                  <CardDescription>
                    Workouts: {healthSummary.workoutSessions} • Avg Protein:{' '}
                    {healthSummary.avgProteinG ?? '—'}g • Avg Sleep:{' '}
                    {healthSummary.avgSleepHours ?? '—'}h
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={monthlyHealth} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#283028" vertical={false} />
                        <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#9EA79D' }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#9EA79D' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: 8, backgroundColor: '#171B17', borderColor: '#303830', color: '#F1F3ED', fontSize: 12 }} />
                        <Area
                          type="monotone"
                          dataKey="workouts"
                          name="Monthly Workouts"
                          stroke="#5A7557"
                          fill="#789575"
                          fillOpacity={0.24}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-[12px]">
                    <div className="rounded-[8px] bg-[#171B17] p-2.5 border border-[#303830]">
                      <span className="text-[#9EA79D]">Weight Shift</span>
                      <p className="font-semibold text-[#F1F3ED]">
                        {healthSummary.weightDeltaKg !== null
                          ? `${healthSummary.weightDeltaKg > 0 ? '+' : ''}${healthSummary.weightDeltaKg} kg`
                          : 'N/A'}
                      </p>
                    </div>
                    <div className="rounded-[8px] bg-[#171B17] p-2.5 border border-[#303830]">
                      <span className="text-[#9EA79D]">Avg Daily Calories</span>
                      <p className="font-semibold text-[#F1F3ED]">
                        {healthSummary.avgCalories ?? '—'} kcal
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </>
      )}
    </div>
  );
}
