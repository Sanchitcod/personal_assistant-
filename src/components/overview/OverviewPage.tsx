import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Dumbbell,
  Flame,
  Moon,
  PiggyBank,
  Scale,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { InsightCard } from '@/components/shared/InsightCard';
import { PeriodSelector } from '@/components/shared/PeriodSelector';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from '@/components/ui/primitives';
import { formatCompactCurrency, formatCurrency } from '@/lib/utils';
import { fetchDashboardInsights } from '@/services/aiClient';
import type {
  AIInsight,
  AppDataset,
  DateRangeFilter,
  NavigationTab,
} from '@/types/domain';
import {
  computeCategoryBreakdown,
  computeFinanceSummary,
  computeHealthSummary,
  computeMonthlyFinanceSeries,
  computeMonthlyHealthSeries,
  filterRecordsByDate,
  generateDeterministicInsights,
  resolveDateBounds,
} from '@/utils/analytics';

interface OverviewPageProps {
  dataset: AppDataset;
  periodFilter: DateRangeFilter;
  onPeriodChange: (next: DateRangeFilter) => void;
  onNavigate: (tab: NavigationTab) => void;
  onAskAboutInsight: (insight: AIInsight) => void;
}

const SAGE_CHART_PALETTE = [
  '#789575',
  '#5A7557',
  '#99B096',
  '#BCC9B0',
  '#E5E8CE',
  '#747A73',
];

export function OverviewPage({
  dataset,
  periodFilter,
  onPeriodChange,
  onNavigate,
  onAskAboutInsight,
}: OverviewPageProps) {
  const { settings } = dataset;
  const bounds = resolveDateBounds(periodFilter);
  const filteredTx = React.useMemo(
    () => filterRecordsByDate(dataset.transactions, periodFilter),
    [dataset.transactions, periodFilter]
  );
  const filteredHealth = React.useMemo(
    () => filterRecordsByDate(dataset.healthRecords, periodFilter),
    [dataset.healthRecords, periodFilter]
  );

  const finSummary = React.useMemo(
    () => computeFinanceSummary(filteredTx),
    [filteredTx]
  );
  const monthlyFinance = React.useMemo(
    () => computeMonthlyFinanceSeries(filteredTx),
    [filteredTx]
  );
  const categoryBreakdown = React.useMemo(
    () => computeCategoryBreakdown(filteredTx).slice(0, 6),
    [filteredTx]
  );
  const healthSummary = React.useMemo(
    () => computeHealthSummary(filteredHealth, settings),
    [filteredHealth, settings]
  );
  const monthlyHealth = React.useMemo(
    () => computeMonthlyHealthSeries(filteredHealth),
    [filteredHealth]
  );
  const weightPoints = React.useMemo(
    () =>
      [...filteredHealth]
        .sort((a, b) => a.date.localeCompare(b.date))
        .filter((r) => r.weightKg !== null)
        .map((r) => ({
          date: r.date.slice(5),
          weightKg: r.weightKg,
          calories: r.calories,
          sleepHours: r.sleepHours,
        })),
    [filteredHealth]
  );

  const [insights, setInsights] = React.useState<AIInsight[]>(() =>
    generateDeterministicInsights(dataset, periodFilter)
  );
  const [insightsLoading, setInsightsLoading] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    setInsights(generateDeterministicInsights(dataset, periodFilter));
    setInsightsLoading(true);
    fetchDashboardInsights(dataset, periodFilter)
      .then((res) => {
        if (active && res.insights.length > 0) {
          setInsights(res.insights);
        }
      })
      .finally(() => {
        if (active) setInsightsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dataset, periodFilter]);

  const todayDisplay = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  })();

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#747A73]">
            <span>{todayDisplay}</span>
            <span aria-hidden="true">•</span>
            <Badge variant="pale">{bounds.label}</Badge>
          </div>
          <h1 className="mt-1.5 text-[28px] font-semibold tracking-tight text-[#252A25] sm:text-[32px]">
            {greeting}, {settings.displayName || 'there'}
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#747A73]">
            Track less manually. Understand more intelligently. Your financial cashflow and physical
            habits unified into one calm intelligence layer.
          </p>
        </div>

        <PeriodSelector value={periodFilter} onChange={onPeriodChange} />
      </section>

      {/* Financial Summary Cards */}
      <section aria-labelledby="finance-summary-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="finance-summary-heading" className="text-[18px] font-semibold text-[#252A25]">
            Financial Summary
          </h2>
          <Button variant="ghost" size="sm" onClick={() => onNavigate('finance')}>
            Open Finance
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryStatCard
            label="Total Income"
            value={formatCurrency(finSummary.totalIncome, settings.currency)}
            hint={`${filteredTx.filter((t) => t.type === 'income').length} income entry(s)`}
            icon={<ArrowUpRight className="h-4 w-4 text-[#789575]" />}
          />
          <SummaryStatCard
            label="Total Expenses"
            value={formatCurrency(finSummary.totalExpenses, settings.currency)}
            hint={
              finSummary.latestMonthChangePct !== null
                ? `${finSummary.latestMonthChangePct >= 0 ? '+' : ''}${finSummary.latestMonthChangePct}% vs prior month`
                : `${filteredTx.filter((t) => t.type === 'expense').length} expense entry(s)`
            }
            icon={<ArrowDownRight className="h-4 w-4 text-[#789575]" />}
          />
          <SummaryStatCard
            label="Net Savings"
            value={formatCurrency(finSummary.netSavings, settings.currency)}
            hint={finSummary.netSavings >= 0 ? 'Positive cashflow surplus' : 'Expenses exceed income'}
            icon={<PiggyBank className="h-4 w-4 text-[#789575]" />}
          />
          <SummaryStatCard
            label="Savings Rate"
            value={`${finSummary.savingsRate}%`}
            hint={
              finSummary.topExpenseCategory
                ? `Top spend: ${finSummary.topExpenseCategory.category}`
                : 'No expenses logged'
            }
            icon={<TrendingUp className="h-4 w-4 text-[#789575]" />}
          />
        </div>
      </section>

      {/* Health Summary Cards */}
      <section aria-labelledby="health-summary-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="health-summary-heading" className="text-[18px] font-semibold text-[#252A25]">
            Health Summary
          </h2>
          <Button variant="ghost" size="sm" onClick={() => onNavigate('health')}>
            Open Health
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryStatCard
            label="Current Weight"
            value={
              healthSummary.latestWeightKg !== null
                ? `${healthSummary.latestWeightKg} kg`
                : '—'
            }
            hint={
              healthSummary.weightDeltaKg !== null
                ? `${healthSummary.weightDeltaKg > 0 ? '+' : ''}${healthSummary.weightDeltaKg} kg over period`
                : 'Log weight to track shift'
            }
            icon={<Scale className="h-4 w-4 text-[#789575]" />}
          />
          <SummaryStatCard
            label="Avg Daily Calories"
            value={
              healthSummary.avgCalories !== null
                ? `${healthSummary.avgCalories.toLocaleString()} kcal`
                : '—'
            }
            hint={
              healthSummary.avgProteinG !== null
                ? `${healthSummary.avgProteinG}g avg protein`
                : `Target: ${settings.dailyCalorieTarget} kcal`
            }
            icon={<Flame className="h-4 w-4 text-[#789575]" />}
          />
          <SummaryStatCard
            label="Workout Frequency"
            value={
              healthSummary.workoutFrequencyPerWeek !== null
                ? `${healthSummary.workoutFrequencyPerWeek} / wk`
                : '—'
            }
            hint={`${healthSummary.workoutSessions} total session(s)`}
            icon={<Dumbbell className="h-4 w-4 text-[#789575]" />}
          />
          <SummaryStatCard
            label="Avg Sleep Duration"
            value={
              healthSummary.avgSleepHours !== null
                ? `${healthSummary.avgSleepHours} hrs`
                : '—'
            }
            hint={`Target: ${settings.dailySleepTarget} hrs/night`}
            icon={<Moon className="h-4 w-4 text-[#789575]" />}
          />
        </div>
      </section>

      {/* Financial Analytics */}
      <section aria-labelledby="fin-analytics-heading" className="space-y-4">
        <h2 id="fin-analytics-heading" className="text-[20px] font-semibold text-[#252A25]">
          Financial Analytics
        </h2>

        {filteredTx.length === 0 ? (
          <EmptyState
            icon={<Wallet className="h-5 w-5" />}
            title="No financial records in this reporting period"
            description="Add a transaction manually or upload a CSV in the Finance module to visualize income, savings, and category breakdowns."
            action={
              <Button onClick={() => onNavigate('finance')}>Go to Finance Tracker</Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Income vs Expenses */}
            <Card>
              <CardHeader>
                <CardTitle>Income vs Expenses</CardTitle>
                <CardDescription>Monthly cashflow comparison</CardDescription>
              </CardHeader>
              <CardContent className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyFinance} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8EBE5" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#747A73' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tickFormatter={(v) => formatCompactCurrency(v, settings.currency)}
                      tick={{ fontSize: 11, fill: '#747A73' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: number) => formatCurrency(val, settings.currency)}
                      contentStyle={{
                        borderRadius: 8,
                        borderColor: '#E8EBE5',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="income" name="Income" fill="#789575" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="expenses" name="Expenses" fill="#C9D2BD" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Monthly Savings Trend */}
            <Card>
              <CardHeader>
                <CardTitle>Monthly Savings Trend</CardTitle>
                <CardDescription>Net savings surplus by month</CardDescription>
              </CardHeader>
              <CardContent className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyFinance} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8EBE5" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#747A73' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tickFormatter={(v) => formatCompactCurrency(v, settings.currency)}
                      tick={{ fontSize: 11, fill: '#747A73' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: number) => formatCurrency(val, settings.currency)}
                      contentStyle={{
                        borderRadius: 8,
                        borderColor: '#E8EBE5',
                        fontSize: 12,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="savings"
                      name="Net Savings"
                      stroke="#789575"
                      strokeWidth={2}
                      fill="#E5E8CE"
                      fillOpacity={0.7}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Spending Category Breakdown */}
            <Card>
              <CardHeader>
                <CardTitle>Spending Breakdown</CardTitle>
                <CardDescription>Top expense categories</CardDescription>
              </CardHeader>
              <CardContent>
                {categoryBreakdown.length === 0 ? (
                  <p className="py-16 text-center text-[13px] text-[#747A73]">
                    No expense entries recorded.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    <div className="h-[150px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={categoryBreakdown}
                            dataKey="amount"
                            nameKey="category"
                            innerRadius={42}
                            outerRadius={66}
                            paddingAngle={2}
                          >
                            {categoryBreakdown.map((_, idx) => (
                              <Cell
                                key={idx}
                                fill={SAGE_CHART_PALETTE[idx % SAGE_CHART_PALETTE.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val: number) => formatCurrency(val, settings.currency)}
                            contentStyle={{
                              borderRadius: 8,
                              borderColor: '#E8EBE5',
                              fontSize: 12,
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12px]">
                      {categoryBreakdown.map((item, idx) => (
                        <div key={item.category} className="flex items-center justify-between gap-1">
                          <span className="flex items-center gap-1.5 truncate text-[#252A25]">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{
                                backgroundColor:
                                  SAGE_CHART_PALETTE[idx % SAGE_CHART_PALETTE.length],
                              }}
                            />
                            <span className="truncate">{item.category}</span>
                          </span>
                          <span className="shrink-0 font-medium text-[#747A73]">
                            {item.percentage}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </section>

      {/* Health Analytics */}
      <section aria-labelledby="health-analytics-heading" className="space-y-4">
        <h2 id="health-analytics-heading" className="text-[20px] font-semibold text-[#252A25]">
          Health Analytics
        </h2>

        {filteredHealth.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-5 w-5" />}
            title="No health records in this reporting period"
            description="Log your daily weight, calories, workouts, or sleep—or import a CSV—to track physical trends."
            action={<Button onClick={() => onNavigate('health')}>Go to Health Tracker</Button>}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Weight Progression */}
            <Card>
              <CardHeader>
                <CardTitle>Weight Progression</CardTitle>
                <CardDescription>Recorded body weight (kg)</CardDescription>
              </CardHeader>
              <CardContent className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weightPoints} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8EBE5" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#747A73' }} axisLine={false} tickLine={false} />
                    <YAxis
                      domain={['dataMin - 1', 'dataMax + 1']}
                      tick={{ fontSize: 11, fill: '#747A73' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E8EBE5', fontSize: 12 }} />
                    <Line
                      type="monotone"
                      dataKey="weightKg"
                      name="Weight (kg)"
                      stroke="#789575"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#789575' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Calorie Consumption Trend */}
            <Card>
              <CardHeader>
                <CardTitle>Calorie Consumption Trend</CardTitle>
                <CardDescription>Monthly average daily calories (kcal)</CardDescription>
              </CardHeader>
              <CardContent className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyHealth} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8EBE5" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#747A73' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#747A73' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E8EBE5', fontSize: 12 }} />
                    <Area
                      type="monotone"
                      dataKey="avgCalories"
                      name="Avg Calories"
                      stroke="#5A7557"
                      strokeWidth={2}
                      fill="#E5E8CE"
                      fillOpacity={0.75}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Workout Consistency */}
            <Card>
              <CardHeader>
                <CardTitle>Workout Consistency</CardTitle>
                <CardDescription>Active sessions logged per month</CardDescription>
              </CardHeader>
              <CardContent className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyHealth} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8EBE5" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#747A73' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#747A73' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E8EBE5', fontSize: 12 }} />
                    <Bar dataKey="workouts" name="Workout Sessions" fill="#789575" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Sleep Duration Trend */}
            <Card>
              <CardHeader>
                <CardTitle>Sleep Duration Trend</CardTitle>
                <CardDescription>Monthly average sleep (hours/night)</CardDescription>
              </CardHeader>
              <CardContent className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyHealth} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8EBE5" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#747A73' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[5, 9]} tick={{ fontSize: 11, fill: '#747A73' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E8EBE5', fontSize: 12 }} />
                    <Line
                      type="monotone"
                      dataKey="avgSleepHours"
                      name="Avg Sleep (hrs)"
                      stroke="#789575"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: '#789575' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        )}
      </section>

      {/* AI-Generated Insights */}
      <section aria-labelledby="ai-insights-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="ai-insights-heading" className="flex items-center gap-2 text-[20px] font-semibold text-[#252A25]">
              <Sparkles className="h-5 w-5 text-[#789575]" />
              AI-Generated Insights
            </h2>
            <p className="text-[13px] text-[#747A73]">
              Every observation is verified against your actual records. Click &ldquo;Reasoning &amp; evidence&rdquo; on any card to inspect source entries.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => onNavigate('insights')}>
            Ask AI Assistant
          </Button>
        </div>

        {insightsLoading && (
          <p className="text-[12px] text-[#747A73]">Refreshing intelligence synthesis…</p>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {insights.map((insight) => (
            <InsightCard
              key={insight.id}
              insight={insight}
              onAskFollowUp={onAskAboutInsight}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function SummaryStatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ReactNode;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-[#747A73]">{label}</span>
        <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#E5E8CE]">
          {icon}
        </div>
      </div>
      <p className="mt-3 text-[24px] font-semibold tracking-tight text-[#252A25]">
        {value}
      </p>
      <p className="mt-1 text-[12px] text-[#747A73]">{hint}</p>
    </Card>
  );
}
