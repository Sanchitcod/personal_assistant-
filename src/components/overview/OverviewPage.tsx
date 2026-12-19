import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowRight,
  Bell,
  Calendar,
  Dumbbell,
  Flame,
  Moon,
  Scale,
  Send,
  Sparkles,
  Sun,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { cn, formatCompactCurrency, formatCurrency } from '@/lib/utils';
import { askAIAssistant, fetchDashboardInsights } from '@/services/aiClient';
import type {
  AIInsight,
  AppDataset,
  DateRangeFilter,
  NavigationTab,
  ReportingPeriod,
} from '@/types/domain';
import {
  computeBudgetStatuses,
  computeFinanceSummary,
  computeHealthSummary,
  computeMonthlyFinanceSeries,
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

const QUICK_PROMPTS = [
  'Where did I spend most?',
  'How is my sleep trend?',
  'Best month overall?',
];

export function OverviewPage({
  dataset,
  periodFilter,
  onPeriodChange,
  onNavigate,
  onAskAboutInsight,
}: OverviewPageProps) {
  const { settings, budgets } = dataset;

  // Scoped Light/Dark switch for Overview (defaults to Dark per MORROW identity)
  const [overviewTheme, setOverviewTheme] = React.useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined' || !window.localStorage) return 'dark';
    const saved = window.localStorage.getItem('morrow_overview_theme_v1');
    return saved === 'light' ? 'light' : 'dark';
  });
  const isLight = overviewTheme === 'light';

  const toggleTheme = () => {
    setOverviewTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          window.localStorage.setItem('morrow_overview_theme_v1', next);
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const [notifOpen, setNotifOpen] = React.useState(false);
  const [finChartMode, setFinChartMode] = React.useState<'compare' | 'savings'>('compare');
  const [healthChartMode, setHealthChartMode] = React.useState<'weight' | 'sleep'>('weight');

  // Inline Ask MORROW state
  const [askInput, setAskInput] = React.useState('');
  const [askLoading, setAskLoading] = React.useState(false);
  const [askReply, setAskReply] = React.useState<{
    question: string;
    answer: string;
    insight: AIInsight;
  } | null>(null);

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
  const allTimeFin = React.useMemo(
    () => computeFinanceSummary(dataset.transactions),
    [dataset.transactions]
  );
  const monthlyFinance = React.useMemo(
    () => computeMonthlyFinanceSeries(filteredTx),
    [filteredTx]
  );
  const healthSummary = React.useMemo(
    () => computeHealthSummary(filteredHealth, settings),
    [filteredHealth, settings]
  );
  const budgetStatuses = React.useMemo(
    () => computeBudgetStatuses(dataset.transactions, budgets),
    [dataset.transactions, budgets]
  );

  const healthSeries = React.useMemo(
    () =>
      [...filteredHealth]
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-10)
        .map((r) => ({
          date: r.date.slice(5),
          weightKg: r.weightKg,
          sleepHours: r.sleepHours,
        })),
    [filteredHealth]
  );

  const latestMonth = monthlyFinance[monthlyFinance.length - 1] || null;
  const prevMonth = monthlyFinance[monthlyFinance.length - 2] || null;
  const monthlyIncome = latestMonth?.income ?? finSummary.totalIncome;
  const monthlyExpenses = latestMonth?.expenses ?? finSummary.totalExpenses;

  const incomeDelta =
    prevMonth && prevMonth.income > 0
      ? Number((((monthlyIncome - prevMonth.income) / prevMonth.income) * 100).toFixed(1))
      : null;
  const expenseDelta =
    prevMonth && prevMonth.expenses > 0
      ? Number((((monthlyExpenses - prevMonth.expenses) / prevMonth.expenses) * 100).toFixed(1))
      : null;

  // AI Insights ("Your Life, Decoded.") — strictly real data
  const [insights, setInsights] = React.useState<AIInsight[]>(() =>
    generateDeterministicInsights(dataset, periodFilter).slice(0, 3)
  );

  React.useEffect(() => {
    let active = true;
    setInsights(generateDeterministicInsights(dataset, periodFilter).slice(0, 3));
    fetchDashboardInsights(dataset, periodFilter).then((res) => {
      if (active && res.insights.length > 0) {
        setInsights(res.insights.slice(0, 3));
      }
    });
    return () => {
      active = false;
    };
  }, [dataset, periodFilter]);

  // Real computed notifications
  const notifications = React.useMemo(() => {
    const items: { id: string; title: string; meta: string }[] = [];
    const overBudgets = budgetStatuses.filter((b) => b.utilizationPct > 100);
    for (const b of overBudgets.slice(0, 2)) {
      items.push({
        id: `n_b_${b.budget.id}`,
        title: `${b.budget.category} budget at ${b.utilizationPct}%`,
        meta: `${formatCurrency(b.spent, settings.currency)} of ${formatCurrency(b.budget.monthlyLimit, settings.currency)}`,
      });
    }
    if (
      healthSummary.avgSleepHours !== null &&
      healthSummary.avgSleepHours < settings.dailySleepTarget
    ) {
      items.push({
        id: 'n_sleep',
        title: `Sleep averaging ${healthSummary.avgSleepHours} hrs`,
        meta: `Below your ${settings.dailySleepTarget} hr target`,
      });
    }
    if (finSummary.savingsRate >= 25) {
      items.push({
        id: 'n_save',
        title: `Strong ${finSummary.savingsRate}% savings rate`,
        meta: `${formatCurrency(finSummary.netSavings, settings.currency)} net saved`,
      });
    }
    if (items.length === 0) {
      items.push({
        id: 'n_ok',
        title: 'All indicators steady',
        meta: 'No alerts in the selected reporting period.',
      });
    }
    return items;
  }, [budgetStatuses, healthSummary.avgSleepHours, settings, finSummary]);

  const handleAsk = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || askLoading) return;
    setAskLoading(true);
    setAskInput('');
    try {
      const res = await askAIAssistant(q, dataset, periodFilter, []);
      setAskReply({ question: q, answer: res.reply, insight: res.insight });
    } finally {
      setAskLoading(false);
    }
  };

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  })();

  const userInitial = (settings.displayName || 'M').trim().charAt(0).toUpperCase();

  // Theme helper tokens scoped cleanly to Overview
  const cardCls = cn(
    'rounded-[16px] border transition-colors duration-200',
    isLight
      ? 'border-[#E5E9E1] bg-white text-[#252A25] shadow-[0_1px_2px_rgba(37,42,37,0.04)]'
      : 'border-[#303830] bg-[#1C221D] text-[#F1F3ED]'
  );
  const subSurfaceCls = cn(
    'rounded-[10px] border',
    isLight
      ? 'border-[#E5E9E1] bg-[#F8F9F6]'
      : 'border-[#303830] bg-[#171B17]'
  );
  const mutedTextCls = isLight ? 'text-[#747A73]' : 'text-[#9EA79D]';
  const primaryTextCls = isLight ? 'text-[#252A25]' : 'text-[#F1F3ED]';
  const gridStroke = isLight ? '#ECEFE8' : '#283028';
  const tickColor = isLight ? '#747A73' : '#9EA79D';
  const tooltipStyle: React.CSSProperties = {
    backgroundColor: isLight ? '#FFFFFF' : '#171B17',
    border: `1px solid ${isLight ? '#E5E9E1' : '#303830'}`,
    borderRadius: 10,
    color: isLight ? '#252A25' : '#F1F3ED',
    fontSize: 12,
  };

  const savingsGaugePct = Math.max(4, Math.min(100, finSummary.savingsRate));

  return (
    <div
      className={cn(
        'space-y-5',
        isLight && 'rounded-[20px] bg-[#F8F9F6] p-5 -m-3 sm:-m-4 sm:p-6'
      )}
    >
      {/* ---------------- 1. COMPACT COMMAND HEADER ---------------- */}
      <header className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-[14px] font-semibold',
              isLight
                ? 'border-[#789575]/40 bg-[#E5E8CE] text-[#252A25]'
                : 'border-[#789575]/45 bg-[#242C24] text-[#E5E8CE]'
            )}
          >
            {userInitial}
          </div>
          <div>
            <h1 className={cn('text-[22px] sm:text-[26px] font-semibold tracking-tight leading-tight', primaryTextCls)}>
              {greeting}, {settings.displayName || 'there'}
            </h1>
            <p className={cn('text-[12.5px]', mutedTextCls)}>
              MORROW — Your life, in perspective.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date Selector */}
          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#789575]" />
            <select
              aria-label="Reporting period"
              value={periodFilter.period}
              onChange={(e) =>
                onPeriodChange({
                  ...periodFilter,
                  period: e.target.value as ReportingPeriod,
                })
              }
              className={cn(
                'h-9 rounded-[10px] border pl-8 pr-6 text-[12.5px] font-medium focus:border-[#789575] focus:outline-none cursor-pointer',
                isLight
                  ? 'border-[#E5E9E1] bg-white text-[#252A25]'
                  : 'border-[#303830] bg-[#1C221D] text-[#F1F3ED]'
              )}
            >
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="ytd">Year to Date</option>
              <option value="all">All History</option>
            </select>
          </div>

          {/* Notifications Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Toggle notifications"
              className={cn(
                'morrow-press relative flex h-9 w-9 items-center justify-center rounded-[10px] border cursor-pointer',
                isLight
                  ? 'border-[#E5E9E1] bg-white text-[#252A25] hover:bg-[#F3F5EF]'
                  : 'border-[#303830] bg-[#1C221D] text-[#F1F3ED] hover:bg-[#242C24]'
              )}
            >
              <Bell className="h-4 w-4" />
              {notifications.length > 0 && (
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#789575]" />
              )}
            </button>

            {notifOpen && (
              <div
                className={cn(
                  'morrow-modal-enter absolute right-0 z-40 mt-2 w-72 rounded-[14px] border p-3.5 shadow-lg',
                  isLight
                    ? 'border-[#E5E9E1] bg-white text-[#252A25]'
                    : 'border-[#384238] bg-[#1C221D] text-[#F1F3ED]'
                )}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold">Alerts &amp; Pacing</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className={cn('text-[11px] cursor-pointer', mutedTextCls)}
                  >
                    Close
                  </button>
                </div>
                <div className="space-y-2">
                  {notifications.map((n) => (
                    <div key={n.id} className={cn(subSurfaceCls, 'p-2.5')}>
                      <p className="text-[12.5px] font-medium">{n.title}</p>
                      <p className={cn('text-[11.5px]', mutedTextCls)}>{n.meta}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Theme Switcher */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch Overview to ${isLight ? 'dark' : 'light'} mode`}
            className={cn(
              'morrow-press inline-flex h-9 items-center gap-0.5 rounded-[10px] border p-1 cursor-pointer',
              isLight
                ? 'border-[#E5E9E1] bg-white'
                : 'border-[#303830] bg-[#1C221D]'
            )}
          >
            <span
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-[7px] transition-colors',
                isLight ? 'bg-[#E5E8CE] text-[#252A25]' : 'text-[#9EA79D]'
              )}
            >
              <Sun className="h-3.5 w-3.5" />
            </span>
            <span
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-[7px] transition-colors',
                !isLight ? 'bg-[#789575] text-[#111411]' : 'text-[#747A73]'
              )}
            >
              <Moon className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      </header>

      {/* ---------------- TOP BENTO ROW (5 / 7 SPLIT) ---------------- */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Financial Health Indicator + Twin Compact Stat Tiles */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* 2. Financial Health Indicator */}
          <div className={cn(cardCls, 'p-5')}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">
                  Financial Health Indicator
                </h2>
                <p className={cn('text-[12px]', mutedTextCls)}>
                  {bounds.label} balance &amp; savings pacing
                </p>
              </div>
              <span
                className={cn(
                  'rounded-[8px] border px-2 py-0.5 text-[11px] font-medium',
                  isLight
                    ? 'border-[#E5E9E1] bg-[#E5E8CE]/60 text-[#252A25]'
                    : 'border-[#789575]/40 bg-[#789575]/18 text-[#E5E8CE]'
                )}
              >
                {finSummary.savingsRate >= 20 ? 'Healthy' : finSummary.savingsRate > 0 ? 'Steady' : 'Needs Review'}
              </span>
            </div>

            {/* Balance + Savings Rate Readout */}
            <div className="mt-4 flex items-end justify-between gap-3">
              <div>
                <p className={cn('text-[11.5px]', mutedTextCls)}>Total Balance</p>
                <p className="text-[24px] font-semibold tracking-tight tabular-nums leading-tight">
                  {formatCurrency(allTimeFin.netSavings, settings.currency)}
                </p>
              </div>
              <div className="text-right">
                <p className={cn('text-[11.5px]', mutedTextCls)}>Savings Rate</p>
                <p className="text-[20px] font-semibold text-[#789575] tabular-nums leading-tight">
                  {finSummary.savingsRate}%
                </p>
              </div>
            </div>

            {/* Compact Sage Gauge Bar (no rainbow gradient!) */}
            <div
              className={cn(
                'mt-3.5 h-2.5 w-full overflow-hidden rounded-full border',
                isLight ? 'border-[#E5E9E1] bg-[#F3F5EF]' : 'border-[#303830] bg-[#171B17]'
              )}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#587255] via-[#789575] to-[#E5E8CE] transition-[width] duration-300"
                style={{
                  width: `${savingsGaugePct}%`,
                  transitionTimingFunction: 'cubic-bezier(0.77, 0, 0.175, 1)',
                }}
              />
            </div>

            <div className={cn('mt-2 flex items-center justify-between text-[11px] tabular-nums', mutedTextCls)}>
              <span>Net saved: {formatCompactCurrency(finSummary.netSavings, settings.currency)}</span>
              <span>Target: 25% rate</span>
            </div>
          </div>

          {/* Twin Compact Stat Tiles (Monthly Income | Monthly Expenses) */}
          <div className="grid grid-cols-2 gap-3.5 flex-1">
            <div className={cn(cardCls, 'flex flex-col justify-between p-4 border-l-2 border-l-[#789575]')}>
              <p className={cn('text-[12px] font-medium', mutedTextCls)}>Monthly Income</p>
              <div className="mt-2">
                <p className="text-[20px] sm:text-[22px] font-semibold tracking-tight tabular-nums">
                  {formatCompactCurrency(monthlyIncome, settings.currency)}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-[11.5px] text-[#789575] tabular-nums">
                  <TrendingUp className="h-3 w-3" />
                  {incomeDelta !== null ? `${incomeDelta >= 0 ? '+' : ''}${incomeDelta}% vs prior` : latestMonth?.month || 'Period'}
                </p>
              </div>
            </div>

            <div className={cn(cardCls, 'flex flex-col justify-between p-4 border-l-2 border-l-[#E5E8CE]')}>
              <p className={cn('text-[12px] font-medium', mutedTextCls)}>Monthly Expenses</p>
              <div className="mt-2">
                <p className="text-[20px] sm:text-[22px] font-semibold tracking-tight tabular-nums">
                  {formatCompactCurrency(monthlyExpenses, settings.currency)}
                </p>
                <p className={cn('mt-1 inline-flex items-center gap-1 text-[11.5px] tabular-nums', mutedTextCls)}>
                  {expenseDelta !== null && expenseDelta <= 0 ? (
                    <TrendingDown className="h-3 w-3 text-[#789575]" />
                  ) : (
                    <TrendingUp className="h-3 w-3" />
                  )}
                  {expenseDelta !== null ? `${expenseDelta >= 0 ? '+' : ''}${expenseDelta}% vs prior` : latestMonth?.month || 'Period'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: 4. Financial Analytics Panel */}
        <div className={cn(cardCls, 'flex flex-col justify-between p-5 lg:col-span-7')}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-[#789575]" />
                <h2 className="text-[15.5px] font-semibold tracking-tight">
                  Financial Analytics
                </h2>
              </div>
              <p className={cn('mt-0.5 text-[12px]', mutedTextCls)}>
                Income vs expenses across {monthlyFinance.length || 0} recorded month(s)
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div
                className={cn(
                  'inline-flex rounded-[8px] border p-0.5 text-[11.5px]',
                  isLight ? 'border-[#E5E9E1] bg-[#F8F9F6]' : 'border-[#303830] bg-[#171B17]'
                )}
              >
                <button
                  type="button"
                  onClick={() => setFinChartMode('compare')}
                  className={cn(
                    'morrow-press rounded-[6px] px-2.5 py-1 font-medium cursor-pointer',
                    finChartMode === 'compare'
                      ? isLight
                        ? 'bg-white text-[#252A25] shadow-xs'
                        : 'bg-[#242C24] text-[#F1F3ED]'
                      : mutedTextCls
                  )}
                >
                  In / Out
                </button>
                <button
                  type="button"
                  onClick={() => setFinChartMode('savings')}
                  className={cn(
                    'morrow-press rounded-[6px] px-2.5 py-1 font-medium cursor-pointer',
                    finChartMode === 'savings'
                      ? isLight
                        ? 'bg-white text-[#252A25] shadow-xs'
                        : 'bg-[#242C24] text-[#F1F3ED]'
                      : mutedTextCls
                  )}
                >
                  Savings
                </button>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('finance')}
                className="inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1 text-[12px] font-medium text-[#789575] hover:underline cursor-pointer"
              >
                Finance
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-4 h-[196px]">
            {monthlyFinance.length === 0 ? (
              <div className={cn('flex h-full items-center justify-center text-[13px]', mutedTextCls)}>
                Add or import financial records to visualize monthly cashflow.
              </div>
            ) : finChartMode === 'compare' ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyFinance} margin={{ top: 6, right: 6, left: -16, bottom: 0 }} barGap={3}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) => formatCompactCurrency(v, settings.currency)}
                    tick={{ fontSize: 10.5, fill: tickColor }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val: number) => formatCurrency(val, settings.currency)}
                    contentStyle={tooltipStyle}
                    cursor={{ fill: isLight ? '#F3F5EF' : '#242C24', opacity: 0.65 }}
                  />
                  <Bar
                    dataKey="income"
                    name="Income"
                    fill={isLight ? '#789575' : '#E5E8CE'}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={20}
                  />
                  <Bar
                    dataKey="expenses"
                    name="Expenses"
                    fill={isLight ? '#C9D2BD' : '#789575'}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={20}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyFinance} margin={{ top: 6, right: 6, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) => formatCompactCurrency(v, settings.currency)}
                    tick={{ fontSize: 10.5, fill: tickColor }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val: number) => formatCurrency(val, settings.currency)}
                    contentStyle={tooltipStyle}
                  />
                  <Area
                    type="monotone"
                    dataKey="savings"
                    name="Net Savings"
                    stroke="#789575"
                    strokeWidth={2}
                    fill="#789575"
                    fillOpacity={isLight ? 0.16 : 0.24}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      {/* ---------------- BOTTOM BENTO ROW (4 / 4 / 4 BALANCED SPLIT) ---------------- */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 3 & 5. Physical Well-being + Compact Health Analytics */}
        <div className={cn(cardCls, 'flex flex-col justify-between p-5 lg:col-span-4')}>
          <div>
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#789575]" />
                <h2 className="text-[15.5px] font-semibold tracking-tight">
                  Physical Well-being
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('health')}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#789575] hover:underline cursor-pointer"
              >
                Health
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <MiniHealthTile
                icon={<Scale className="h-3.5 w-3.5 text-[#789575]" />}
                label="Weight"
                value={healthSummary.latestWeightKg !== null ? `${healthSummary.latestWeightKg} kg` : '—'}
                subCls={subSurfaceCls}
                mutedCls={mutedTextCls}
              />
              <MiniHealthTile
                icon={<Dumbbell className="h-3.5 w-3.5 text-[#789575]" />}
                label="Consistency"
                value={healthSummary.workoutConsistencyPct !== null ? `${healthSummary.workoutConsistencyPct}%` : '—'}
                subCls={subSurfaceCls}
                mutedCls={mutedTextCls}
              />
              <MiniHealthTile
                icon={<Flame className="h-3.5 w-3.5 text-[#789575]" />}
                label="Avg Calories"
                value={healthSummary.avgCalories !== null ? `${healthSummary.avgCalories}` : '—'}
                subCls={subSurfaceCls}
                mutedCls={mutedTextCls}
              />
              <MiniHealthTile
                icon={<Moon className="h-3.5 w-3.5 text-[#789575]" />}
                label="Avg Sleep"
                value={healthSummary.avgSleepHours !== null ? `${healthSummary.avgSleepHours}h` : '—'}
                subCls={subSurfaceCls}
                mutedCls={mutedTextCls}
              />
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#303830]/20">
            <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
              <span className={mutedTextCls}>
                {healthChartMode === 'weight' ? 'Weight trend (kg)' : 'Sleep trend (hrs)'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHealthChartMode('weight')}
                  className={cn(
                    'cursor-pointer font-medium',
                    healthChartMode === 'weight' ? 'text-[#789575]' : mutedTextCls
                  )}
                >
                  Weight
                </button>
                <span className={mutedTextCls}>·</span>
                <button
                  type="button"
                  onClick={() => setHealthChartMode('sleep')}
                  className={cn(
                    'cursor-pointer font-medium',
                    healthChartMode === 'sleep' ? 'text-[#789575]' : mutedTextCls
                  )}
                >
                  Sleep
                </button>
              </div>
            </div>
            <div className="h-[88px]">
              {healthSeries.length > 1 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={healthSeries} margin={{ top: 4, right: 2, left: -24, bottom: 0 }}>
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
                    <YAxis
                      domain={healthChartMode === 'weight' ? ['dataMin - 1', 'dataMax + 1'] : [4, 10]}
                      tick={{ fontSize: 10, fill: tickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area
                      type="monotone"
                      dataKey={healthChartMode === 'weight' ? 'weightKg' : 'sleepHours'}
                      name={healthChartMode === 'weight' ? 'Weight (kg)' : 'Sleep (hrs)'}
                      stroke="#789575"
                      strokeWidth={2}
                      fill="#789575"
                      fillOpacity={isLight ? 0.16 : 0.24}
                      connectNulls
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className={cn('flex h-full items-center justify-center text-[12px]', mutedTextCls)}>
                  Log 2+ health entries to plot trend.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 6. AI Intelligence: "Your Life, Decoded." */}
        <div className={cn(cardCls, 'flex flex-col justify-between p-5 lg:col-span-4')}>
          <div>
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#789575]" />
                <h2 className="text-[15.5px] font-semibold tracking-tight">
                  Your Life, Decoded.
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('insights')}
                className="text-[12px] font-medium text-[#789575] hover:underline cursor-pointer"
              >
                Analyst
              </button>
            </div>

            <div className="space-y-2.5">
              {insights.map((ins) => (
                <button
                  key={ins.id}
                  type="button"
                  onClick={() => onAskAboutInsight(ins)}
                  className={cn(
                    'morrow-press flex w-full flex-col gap-1 p-3 text-left transition-colors hover:border-[#789575]/60 cursor-pointer',
                    subSurfaceCls
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#789575]">
                      {ins.domain}
                    </span>
                    <span className={cn('text-[10.5px]', mutedTextCls)}>
                      {ins.confidence}
                    </span>
                  </div>
                  <p className="text-[13px] font-medium leading-snug">{ins.title}</p>
                  <p className={cn('line-clamp-2 text-[11.5px] leading-snug', mutedTextCls)}>
                    {ins.observation}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 7. Ask MORROW — Inline Conversational Input */}
        <div className={cn(cardCls, 'flex flex-col justify-between p-5 lg:col-span-4')}>
          <div className="space-y-3">
            <div>
              <h2 className="text-[15.5px] font-semibold tracking-tight">
                Ask MORROW
              </h2>
              <p className={cn('mt-0.5 text-[12px]', mutedTextCls)}>
                Query your actual financial and health records in plain English.
              </p>
            </div>

            {/* Quick Prompt Pills */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleAsk(prompt)}
                  className={cn(
                    'morrow-press rounded-[8px] border px-2.5 py-1 text-[11.5px] font-medium cursor-pointer hover:border-[#789575]',
                    isLight
                      ? 'border-[#E5E9E1] bg-[#F8F9F6] text-[#252A25]'
                      : 'border-[#303830] bg-[#171B17] text-[#E5E8CE]'
                  )}
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Inline Reply Area */}
            <div className={cn(subSurfaceCls, 'min-h-[118px] p-3 text-[12.5px] leading-relaxed')}>
              {askLoading ? (
                <p className={mutedTextCls}>Analyzing your records…</p>
              ) : askReply ? (
                <div className="space-y-2">
                  <p className="text-[11.5px] font-medium text-[#789575]">
                    &ldquo;{askReply.question}&rdquo;
                  </p>
                  <p className={primaryTextCls}>{askReply.answer}</p>
                  <button
                    type="button"
                    onClick={() => onAskAboutInsight(askReply.insight)}
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#789575] hover:underline cursor-pointer"
                  >
                    Inspect evidence in AI Analyst
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <p className={mutedTextCls}>
                  Ask about spending shifts, recurring charges, savings pacing, protein consistency, or how habits moved together.
                </p>
              )}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk(askInput);
            }}
            className="mt-3 flex items-center gap-2"
          >
            <input
              type="text"
              aria-label="Ask MORROW"
              placeholder="Ask about your finances or health..."
              value={askInput}
              onChange={(e) => setAskInput(e.target.value)}
              disabled={askLoading}
              className={cn(
                'h-9.5 flex-1 rounded-[10px] border px-3 text-[13px] focus:border-[#789575] focus:outline-none',
                isLight
                  ? 'border-[#E5E9E1] bg-[#F8F9F6] text-[#252A25] placeholder:text-[#747A73]/70'
                  : 'border-[#303830] bg-[#141814] text-[#F1F3ED] placeholder:text-[#9EA79D]/65'
              )}
            />
            <button
              type="submit"
              disabled={askLoading || !askInput.trim()}
              aria-label="Send question to MORROW"
              className="morrow-press flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-[10px] bg-[#789575] text-[#111411] hover:bg-[#88A685] disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}

function MiniHealthTile({
  icon,
  label,
  value,
  subCls,
  mutedCls,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  subCls: string;
  mutedCls: string;
}) {
  return (
    <div className={cn(subCls, 'p-2.5')}>
      <div className={cn('flex items-center gap-1.5 text-[11px]', mutedCls)}>
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <p className="mt-1 text-[16px] font-semibold tracking-tight tabular-nums">
        {value}
      </p>
    </div>
  );
}
