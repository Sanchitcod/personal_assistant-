import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  ArrowDown,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  Layers,
  Pencil,
  PieChart as PieChartIcon,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  Wallet,
} from 'lucide-react';
import { CSVImportModal } from '@/components/csv/CSVImportModal';
import { MyCardsDeck } from '@/components/finance/MyCardsDeck';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Label,
  Modal,
  Select,
} from '@/components/ui/primitives';
import {
  FINANCE_EXPENSE_CATEGORIES,
  FINANCE_INCOME_CATEGORIES,
} from '@/data/demoData';
import {
  cn,
  formatCompactCurrency,
  formatCurrency,
  formatDisplayDate,
  generateId,
  sanitizeText,
} from '@/lib/utils';
import type {
  AppDataset,
  Budget,
  DateRangeFilter,
  FinancialGoal,
  NavigationTab,
  Transaction,
  TransactionType,
} from '@/types/domain';
import {
  computeCategoryBreakdown,
  computeFinanceSummary,
  computeMonthlyFinanceSeries,
  filterRecordsByDate,
  getTodayISO,
} from '@/utils/analytics';

interface FinancePageProps {
  dataset: AppDataset;
  onAddTransaction: (tx: Transaction) => void;
  onUpdateTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onImportTransactions: (txs: Transaction[]) => void;
  onSaveBudget: (budget: Budget) => void;
  onDeleteBudget: (id: string) => void;
  onSaveGoal: (goal: FinancialGoal) => void;
  onDeleteGoal: (id: string) => void;
  onNavigate?: (tab: NavigationTab) => void;
}

interface MiniInsight {
  id: string;
  icon: 'trend' | 'repeat' | 'goal' | 'alert';
  title: string;
  detail: string;
  evidence: string;
}

const DONUT_SAGE_PALETTE = [
  '#E5E8CE',
  '#789575',
  '#5D785A',
  '#465A44',
  '#324032',
  '#8C958B',
];

const DARK_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#171B17',
  border: '1px solid #303830',
  borderRadius: 10,
  color: '#F1F3ED',
  fontSize: 12,
};

function getMonogram(text: string): string {
  const clean = text.replace(/[^a-zA-Z0-9\s]/g, '').trim();
  if (!clean) return 'TX';
  const words = clean.split(/\s+/);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function pctDelta(current: number, previous: number | null): number | null {
  if (previous === null || previous === 0) return null;
  return Number((((current - previous) / Math.abs(previous)) * 100).toFixed(1));
}

function exportTransactionsCSV(transactions: Transaction[]) {
  const header = 'Date,Description,Category,Type,Amount,Source';
  const rows = transactions.map((t) => {
    const safeDesc = `"${t.description.replace(/"/g, '""')}"`;
    const safeCat = `"${t.category.replace(/"/g, '""')}"`;
    return `${t.date},${safeDesc},${safeCat},${t.type},${t.amount},${t.source}`;
  });
  const blob = new Blob([[header, ...rows].join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `morrow_transactions_${getTodayISO()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function computeFinanceMiniInsights(
  transactions: Transaction[],
  currency: AppDataset['settings']['currency']
): MiniInsight[] {
  const list: MiniInsight[] = [];
  const monthly = computeMonthlyFinanceSeries(transactions);
  const breakdown = computeCategoryBreakdown(transactions);
  const expenses = transactions.filter((t) => t.type === 'expense');

  // 1. Spending pattern shift
  if (monthly.length >= 2) {
    const curr = monthly[monthly.length - 1];
    const prev = monthly[monthly.length - 2];
    const diffPct = pctDelta(curr.expenses, prev.expenses);
    if (diffPct !== null) {
      list.push({
        id: 'mi_spend',
        icon: 'trend',
        title:
          diffPct > 0
            ? `Spending is up ${Math.abs(diffPct)}%`
            : diffPct < 0
              ? `Spending is down ${Math.abs(diffPct)}%`
              : 'Spending held steady',
        detail: `${formatCurrency(curr.expenses, currency)} in ${curr.month} vs ${formatCurrency(prev.expenses, currency)} in ${prev.month}.`,
        evidence: `Calculated across all recorded expenses in ${prev.monthKey} and ${curr.monthKey}.`,
      });
    }
  } else if (breakdown[0]) {
    list.push({
      id: 'mi_top_cat',
      icon: 'trend',
      title: `${breakdown[0].category} leads spending`,
      detail: `${formatCurrency(breakdown[0].amount, currency)} (${breakdown[0].percentage}% of expenses).`,
      evidence: 'Top expense category across your currently selected date range.',
    });
  }

  // 2. Recurring payments detection (same merchant/description >= 2 times)
  const counts = new Map<string, { label: string; count: number; total: number }>();
  for (const tx of expenses) {
    const key = tx.description.toLowerCase().trim();
    const entry = counts.get(key) || { label: tx.description, count: 0, total: 0 };
    entry.count += 1;
    entry.total += tx.amount;
    counts.set(key, entry);
  }
  const recurring = Array.from(counts.values()).filter((e) => e.count >= 2);
  if (recurring.length > 0) {
    const recMonthlyTotal = recurring.reduce((acc, r) => acc + r.total / Math.max(1, monthly.length), 0);
    const topNames = recurring
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map((r) => `${r.label} (${r.count}×)`)
      .join(', ');
    list.push({
      id: 'mi_recurring',
      icon: 'repeat',
      title: `${recurring.length} recurring payment${recurring.length === 1 ? '' : 's'}`,
      detail: `Avg ${formatCurrency(Math.round(recMonthlyTotal), currency)}/mo across repeats.`,
      evidence: `Detected repeated merchants/descriptions: ${topNames}.`,
    });
  }

  // 3. Savings rate improvement
  if (monthly.length >= 2) {
    const curr = monthly[monthly.length - 1];
    const prev = monthly[monthly.length - 2];
    const deltaPts = Number((curr.savingsRate - prev.savingsRate).toFixed(1));
    list.push({
      id: 'mi_savings',
      icon: 'goal',
      title:
        deltaPts >= 0 ? 'Savings rate improved' : 'Savings rate dipped',
      detail: `Now ${curr.savingsRate}%, ${deltaPts >= 0 ? 'up' : 'down'} from ${prev.savingsRate}% in ${prev.month}.`,
      evidence: `Net savings divided by total income for ${curr.monthKey} vs ${prev.monthKey}.`,
    });
  }

  // 4. Unusual / largest single expenditure
  if (expenses.length >= 4 && list.length < 3) {
    const avgExp = expenses.reduce((a, b) => a + b.amount, 0) / expenses.length;
    const largest = [...expenses].sort((a, b) => b.amount - a.amount)[0];
    if (largest && largest.amount >= avgExp * 1.8) {
      list.push({
        id: 'mi_unusual',
        icon: 'alert',
        title: 'Largest single expense',
        detail: `${largest.description}: ${formatCurrency(largest.amount, currency)} on ${formatDisplayDate(largest.date)}.`,
        evidence: `Average expense is ${formatCurrency(Math.round(avgExp), currency)}. This transaction is ${(largest.amount / avgExp).toFixed(1)}× the average.`,
      });
    }
  }

  if (list.length === 0) {
    list.push({
      id: 'mi_empty',
      icon: 'trend',
      title: 'Add more records for insights',
      detail: 'Import a CSV or log transactions across 2+ months to spot patterns.',
      evidence: 'MORROW never fabricates financial insights without underlying records.',
    });
  }

  return list.slice(0, 3);
}

export function FinancePage({
  dataset,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onImportTransactions,
  onSaveGoal,
  onDeleteGoal,
  onNavigate,
}: FinancePageProps) {
  const { transactions, goals, settings } = dataset;

  // Filters
  const [period, setPeriod] = React.useState<DateRangeFilter['period']>('ytd');
  const [chartGranularity, setChartGranularity] = React.useState<'monthly' | 'quarterly'>('monthly');
  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('all');
  const [showAllTransactions, setShowAllTransactions] = React.useState(false);
  const [txPage, setTxPage] = React.useState(1);
  const TX_PAGE_SIZE = 50;

  // Modals
  const [txModalOpen, setTxModalOpen] = React.useState(false);
  const [editingTx, setEditingTx] = React.useState<Transaction | null>(null);
  const [csvOpen, setCsvOpen] = React.useState(false);
  const [goalModalOpen, setGoalModalOpen] = React.useState(false);
  const [editingGoal, setEditingGoal] = React.useState<FinancialGoal | null>(null);
  const [selectedInsight, setSelectedInsight] = React.useState<MiniInsight | null>(null);

  const allCategories = React.useMemo(() => {
    const set = new Set<string>([
      ...FINANCE_EXPENSE_CATEGORIES,
      ...FINANCE_INCOME_CATEGORIES,
      ...transactions.map((t) => t.category),
    ]);
    return Array.from(set).sort();
  }, [transactions]);

  const periodTransactions = React.useMemo(
    () => filterRecordsByDate(transactions, { period }),
    [transactions, period]
  );

  const filteredTransactions = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...periodTransactions]
      .filter((t) => {
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        if (
          q &&
          !t.description.toLowerCase().includes(q) &&
          !t.category.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [periodTransactions, search, categoryFilter]);

  React.useEffect(() => {
    setTxPage(1);
  }, [search, categoryFilter, period, showAllTransactions]);

  const txTotalPages = Math.max(1, Math.ceil(filteredTransactions.length / TX_PAGE_SIZE));
  const safeTxPage = Math.min(txPage, txTotalPages);
  const visibleTransactions = showAllTransactions
    ? filteredTransactions.slice((safeTxPage - 1) * TX_PAGE_SIZE, safeTxPage * TX_PAGE_SIZE)
    : filteredTransactions.slice(0, 5);

  // Deterministic Summaries
  const allTimeSummary = React.useMemo(
    () => computeFinanceSummary(transactions),
    [transactions]
  );
  const periodSummary = React.useMemo(
    () => computeFinanceSummary(periodTransactions),
    [periodTransactions]
  );
  const monthlySeries = React.useMemo(
    () => computeMonthlyFinanceSeries(periodTransactions),
    [periodTransactions]
  );
  const categoryBreakdown = React.useMemo(
    () => computeCategoryBreakdown(periodTransactions),
    [periodTransactions]
  );
  const miniInsights = React.useMemo(
    () => computeFinanceMiniInsights(periodTransactions, settings.currency),
    [periodTransactions, settings.currency]
  );

  // Quarterly rollup if selected
  const chartData = React.useMemo(() => {
    if (chartGranularity === 'monthly') return monthlySeries;
    const map = new Map<string, { month: string; income: number; expenses: number }>();
    for (const m of monthlySeries) {
      const [yr, mo] = m.monthKey.split('-');
      const q = Math.ceil(Number(mo) / 3);
      const key = `${yr}-Q${q}`;
      const existing = map.get(key) || { month: `Q${q} ${yr.slice(2)}`, income: 0, expenses: 0 };
      existing.income += m.income;
      existing.expenses += m.expenses;
      map.set(key, existing);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val);
  }, [monthlySeries, chartGranularity]);

  // Latest vs Previous Month deltas
  const latestMonth = monthlySeries[monthlySeries.length - 1] || null;
  const prevMonth = monthlySeries[monthlySeries.length - 2] || null;
  const monthlyIncome = latestMonth?.income ?? periodSummary.totalIncome;
  const monthlyExpenses = latestMonth?.expenses ?? periodSummary.totalExpenses;
  const monthlyNetSavings = latestMonth?.savings ?? periodSummary.netSavings;
  const monthlySavingsRate = latestMonth?.savingsRate ?? periodSummary.savingsRate;

  const balanceDelta = pctDelta(allTimeSummary.netSavings, prevMonth ? allTimeSummary.netSavings - (latestMonth?.savings ?? 0) : null);
  const incomeDelta = pctDelta(monthlyIncome, prevMonth?.income ?? null);
  const expenseDelta = pctDelta(monthlyExpenses, prevMonth?.expenses ?? null);
  const savingsDelta = pctDelta(monthlyNetSavings, prevMonth?.savings ?? null);
  const rateDeltaPp =
    latestMonth && prevMonth
      ? Number((latestMonth.savingsRate - prevMonth.savingsRate).toFixed(1))
      : null;

  // Donut top 5 + Others rollup
  const donutData = React.useMemo(() => {
    if (categoryBreakdown.length <= 5) return categoryBreakdown;
    const top = categoryBreakdown.slice(0, 5);
    const rest = categoryBreakdown.slice(5);
    const otherAmt = rest.reduce((acc, c) => acc + c.amount, 0);
    const otherPct = Number(
      rest.reduce((acc, c) => acc + c.percentage, 0).toFixed(1)
    );
    return [...top, { category: 'Others', amount: Number(otherAmt.toFixed(2)), percentage: otherPct }];
  }, [categoryBreakdown]);

  // Goals on-track metric (>= 50% progress counts as on track for the summary badge)
  const onTrackGoals = goals.filter((g) => {
    const pct = g.targetAmount > 0 ? (g.currentAmount / g.targetAmount) * 100 : 0;
    return pct >= 50;
  }).length;

  const openNewTx = () => {
    setEditingTx(null);
    setTxModalOpen(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setTxModalOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Top Header Row */}
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[12px] font-medium text-[#9EA79D]">Finance</p>
          <h1 className="mt-0.5 text-[30px] font-semibold tracking-tight text-[#F1F3ED] leading-tight">
            Finance
          </h1>
          <p className="mt-1 text-[13.5px] text-[#9EA79D]">
            Track your money, spot patterns and build a healthier financial routine.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Range Selector */}
          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#E5E8CE]" />
            <Select
              aria-label="Select date range"
              value={period}
              onChange={(e) => setPeriod(e.target.value as DateRangeFilter['period'])}
              className="h-9.5 w-[210px] rounded-[10px] border-[#303830] bg-[#1C221D] pl-9 text-[13px]"
            >
              <option value="ytd">Jan 1, 2026 – Dec 31, 2026</option>
              <option value="all">All Recorded History</option>
              <option value="90d">Last 90 Days</option>
              <option value="30d">Last 30 Days</option>
            </Select>
          </div>

          <Button
            variant="outline"
            size="md"
            onClick={() => setCsvOpen(true)}
            className="h-9.5 rounded-[10px] bg-[#1C221D] text-[13px]"
          >
            <Upload className="h-3.5 w-3.5 text-[#789575]" />
            Import CSV
          </Button>

          <Button
            size="md"
            onClick={openNewTx}
            className="h-9.5 rounded-[10px] bg-[#E5E8CE] text-[#111411] hover:bg-[#D7DCBD] text-[13px] font-semibold"
          >
            <Plus className="h-4 w-4" />
            Add Transaction
          </Button>
        </div>
      </header>

      {/* ROW 1: 5 Financial Summary KPI Cards */}
      <section aria-label="Financial summary metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {/* Hero Total Balance Card (with subtle sage wave) */}
        <div className="relative overflow-hidden rounded-[16px] border border-[#303830] bg-[#1C221D] p-5 transition-colors hover:border-[#424E42]">
          <svg
            aria-hidden="true"
            viewBox="0 0 240 120"
            fill="none"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full opacity-55"
            preserveAspectRatio="none"
          >
            <path
              d="M0 95 C 45 80, 90 105, 135 65 C 175 28, 205 18, 240 35 L 240 120 L 0 120 Z"
              fill="#789575"
              fillOpacity="0.22"
            />
          </svg>
          <div className="relative">
            <div className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#303830] bg-[#242C24]">
              <Wallet className="h-4 w-4 text-[#E5E8CE]" />
            </div>
            <p className="mt-3 text-[12.5px] font-medium text-[#9EA79D]">Total Balance</p>
            <p className="mt-1 text-[26px] font-semibold tracking-tight text-[#F1F3ED] tabular-nums">
              {formatCurrency(allTimeSummary.netSavings, settings.currency)}
            </p>
            <DeltaLine value={balanceDelta} suffix="% from last period" />
          </div>
        </div>

        <MetricCard
          icon={<ArrowDown className="h-4 w-4 text-[#E5E8CE]" />}
          label="Monthly Income"
          value={formatCurrency(monthlyIncome, settings.currency)}
          delta={incomeDelta}
          suffix="%"
        />

        <MetricCard
          icon={<RefreshCw className="h-4 w-4 text-[#E5E8CE]" />}
          label="Monthly Expenses"
          value={formatCurrency(monthlyExpenses, settings.currency)}
          delta={expenseDelta}
          suffix="%"
          invertColor
        />

        <MetricCard
          icon={<Layers className="h-4 w-4 text-[#E5E8CE]" />}
          label="Net Savings"
          value={formatCurrency(monthlyNetSavings, settings.currency)}
          delta={savingsDelta}
          suffix="%"
        />

        <MetricCard
          icon={<PieChartIcon className="h-4 w-4 text-[#E5E8CE]" />}
          label="Savings Rate"
          value={`${monthlySavingsRate}%`}
          delta={rateDeltaPp}
          suffix=" pp"
        />
      </section>

      {/* ROW 2: My Cards | Income vs Expenses | Spending Breakdown */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <MyCardsDeck
            holderName={settings.displayName}
            currency={settings.currency}
            totalBalance={allTimeSummary.netSavings}
          />
        </div>

        {/* Income vs Expenses Card */}
        <div className="flex flex-col rounded-[16px] border border-[#303830] bg-[#1C221D] p-5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#E5E8CE]" />
              <h2 className="text-[16px] font-semibold tracking-tight text-[#F1F3ED]">
                Income vs Expenses
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-3 text-[11.5px] text-[#9EA79D] sm:flex">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#E5E8CE]" /> Income
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#789575]" /> Expenses
                </span>
              </div>
              <Select
                aria-label="Chart granularity"
                value={chartGranularity}
                onChange={(e) =>
                  setChartGranularity(e.target.value as 'monthly' | 'quarterly')
                }
                className="h-7.5 w-[108px] rounded-[8px] bg-[#242C24] px-2 text-[12px]"
              >
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
              </Select>
            </div>
          </div>

          <div className="h-[235px] flex-1">
            {chartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-[13px] text-[#9EA79D]">
                Add or import transactions to view cashflow comparisons.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 4, left: -16, bottom: 0 }} barGap={3}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#283028" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11.5, fill: '#9EA79D' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatCompactCurrency(v, settings.currency)}
                    tick={{ fontSize: 11, fill: '#9EA79D' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val: number) => formatCurrency(val, settings.currency)}
                    contentStyle={DARK_TOOLTIP_STYLE}
                    itemStyle={{ color: '#F1F3ED' }}
                    labelStyle={{ color: '#E5E8CE', marginBottom: 2 }}
                    cursor={{ fill: '#242C24', opacity: 0.55 }}
                  />
                  <Bar
                    dataKey="income"
                    name="Income"
                    fill="#E5E8CE"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={18}
                  />
                  <Bar
                    dataKey="expenses"
                    name="Expenses"
                    fill="#789575"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Spending Breakdown Donut Card */}
        <div className="flex flex-col rounded-[16px] border border-[#303830] bg-[#1C221D] p-5 lg:col-span-3">
          <div className="flex items-center gap-2 mb-3">
            <Layers className="h-4 w-4 text-[#E5E8CE]" />
            <h2 className="text-[16px] font-semibold tracking-tight text-[#F1F3ED]">
              Spending Breakdown
            </h2>
          </div>

          {donutData.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-12 text-[13px] text-[#9EA79D]">
              No expenses recorded.
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-between gap-3">
              <div className="relative h-[168px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="amount"
                      nameKey="category"
                      innerRadius={52}
                      outerRadius={74}
                      paddingAngle={2}
                      stroke="#1C221D"
                      strokeWidth={2}
                    >
                      {donutData.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={DONUT_SAGE_PALETTE[idx % DONUT_SAGE_PALETTE.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number) => formatCurrency(val, settings.currency)}
                      contentStyle={DARK_TOOLTIP_STYLE}
                      itemStyle={{ color: '#F1F3ED' }}
                    />
                  </PieChart>
                </ResponsiveContainer>

                {/* Center Label */}
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[16px] font-semibold text-[#F1F3ED] tabular-nums">
                    {formatCompactCurrency(periodSummary.totalExpenses, settings.currency)}
                  </span>
                  <span className="text-[11px] text-[#9EA79D]">Total Spent</span>
                </div>
              </div>

              <div className="space-y-1.5 text-[12px]">
                {donutData.slice(0, 6).map((item, idx) => (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() =>
                      setCategoryFilter(
                        categoryFilter === item.category ? 'all' : item.category
                      )
                    }
                    className="flex w-full items-center justify-between gap-2 rounded-[6px] px-1.5 py-0.5 text-left hover:bg-[#242C24] transition-colors cursor-pointer"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-[#F1F3ED]">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            DONUT_SAGE_PALETTE[idx % DONUT_SAGE_PALETTE.length],
                        }}
                      />
                      <span className="truncate">{item.category}</span>
                    </span>
                    <span className="shrink-0 font-medium text-[#E5E8CE] tabular-nums">
                      {item.percentage}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ROW 3: Recent Transactions | AI Financial Insights | Your Goals */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Recent Transactions Card */}
        <div className="flex flex-col rounded-[16px] border border-[#303830] bg-[#1C221D] p-5 lg:col-span-6">
          <div className="flex flex-col gap-3 mb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#E5E8CE]" />
              <h2 className="text-[16px] font-semibold tracking-tight text-[#F1F3ED]">
                Recent Transactions
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#9EA79D]" />
                <Input
                  placeholder="Search transactions..."
                  aria-label="Search transactions"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-8 w-[165px] rounded-[8px] pl-8 text-[12px]"
                />
              </div>

              <Select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-8 w-[130px] rounded-[8px] text-[12px]"
              >
                <option value="all">All Categories</option>
                {allCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>

              <button
                type="button"
                onClick={() => exportTransactionsCSV(filteredTransactions)}
                title="Export filtered transactions as CSV"
                aria-label="Export transactions CSV"
                className="morrow-press flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#303830] bg-[#242C24] text-[#E5E8CE] hover:border-[#789575] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title="No matching transactions"
              description="Try clearing search/category filters, adding a transaction, or importing a CSV."
              action={
                <Button size="sm" onClick={openNewTx}>
                  Add Transaction
                </Button>
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="border-b border-[#303830] text-[11.5px] font-medium text-[#9EA79D]">
                    <tr>
                      <th className="pb-2.5 pr-3 font-medium">Transaction</th>
                      <th className="pb-2.5 px-2 font-medium">Category</th>
                      <th className="pb-2.5 px-2 font-medium">Date</th>
                      <th className="pb-2.5 px-2 font-medium">Type</th>
                      <th className="pb-2.5 pl-2 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#303830]/60">
                    {visibleTransactions.map((tx) => (
                      <tr
                        key={tx.id}
                        className="group transition-colors hover:bg-[#242C24]/55"
                      >
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={cn(
                                'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold',
                                tx.type === 'income'
                                  ? 'border-[#789575]/45 bg-[#789575]/20 text-[#E5E8CE]'
                                  : 'border-[#303830] bg-[#242C24] text-[#F1F3ED]'
                              )}
                            >
                              {getMonogram(tx.description)}
                            </div>
                            <span className="max-w-[140px] truncate font-medium text-[#F1F3ED]">
                              {tx.description}
                            </span>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 whitespace-nowrap">
                          <Badge variant="neutral">{tx.category}</Badge>
                        </td>
                        <td className="px-2 py-2.5 whitespace-nowrap text-[#9EA79D] tabular-nums">
                          {formatDisplayDate(tx.date)}
                        </td>
                        <td className="px-2 py-2.5 whitespace-nowrap">
                          <Badge variant={tx.type === 'income' ? 'sage' : 'outline'}>
                            {tx.type === 'income' ? 'Income' : 'Expense'}
                          </Badge>
                        </td>
                        <td className="pl-2 py-2.5 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-2">
                            <span
                              className={cn(
                                'font-semibold tabular-nums',
                                tx.type === 'income' ? 'text-[#E5E8CE]' : 'text-[#F1F3ED]'
                              )}
                            >
                              {tx.type === 'income' ? '+ ' : '- '}
                              {formatCurrency(tx.amount, settings.currency)}
                            </span>
                            <div className="flex items-center gap-0.5 opacity-40 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
                              <button
                                type="button"
                                onClick={() => openEditTx(tx)}
                                aria-label={`Edit ${tx.description}`}
                                className="rounded-[6px] p-1 text-[#9EA79D] hover:bg-[#242C24] hover:text-[#F1F3ED] cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteTransaction(tx.id)}
                                aria-label={`Delete ${tx.description}`}
                                className="rounded-[6px] p-1 text-[#9EA79D] hover:bg-[#242C24] hover:text-[#F1F3ED] cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filteredTransactions.length > 5 && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#303830] pt-3 text-[12px]">
                  <span className="text-[#9EA79D] tabular-nums">
                    {showAllTransactions
                      ? `Page ${safeTxPage} of ${txTotalPages} (${filteredTransactions.length} total)`
                      : `Showing ${visibleTransactions.length} of ${filteredTransactions.length}`}
                  </span>
                  <div className="flex items-center gap-2">
                    {showAllTransactions && txTotalPages > 1 && (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={safeTxPage <= 1}
                          onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                          className="rounded-[6px] border border-[#303830] bg-[#171B17] px-2.5 py-1 text-[11.5px] text-[#F1F3ED] disabled:opacity-40 cursor-pointer"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          disabled={safeTxPage >= txTotalPages}
                          onClick={() => setTxPage((p) => Math.min(txTotalPages, p + 1))}
                          className="rounded-[6px] border border-[#303830] bg-[#171B17] px-2.5 py-1 text-[11.5px] text-[#F1F3ED] disabled:opacity-40 cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowAllTransactions((prev) => !prev)}
                      className="font-medium text-[#E5E8CE] hover:text-[#789575] transition-colors cursor-pointer"
                    >
                      {showAllTransactions ? 'Show compact (5)' : `View all ${filteredTransactions.length}`}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* AI Financial Insights Card */}
        <div className="flex flex-col justify-between rounded-[16px] border border-[#303830] bg-[#1C221D] p-5 lg:col-span-3">
          <div>
            <div className="flex items-center gap-2 mb-3.5">
              <h2 className="text-[16px] font-semibold tracking-tight text-[#F1F3ED]">
                AI Financial Insights
              </h2>
              <Sparkles className="h-4 w-4 text-[#E5E8CE]" />
            </div>

            <div className="space-y-2.5">
              {miniInsights.map((ins) => {
                const Icon =
                  ins.icon === 'repeat'
                    ? Repeat
                    : ins.icon === 'goal'
                      ? Target
                      : ins.icon === 'alert'
                        ? AlertCircle
                        : TrendingUp;
                return (
                  <button
                    key={ins.id}
                    type="button"
                    onClick={() => setSelectedInsight(ins)}
                    className="morrow-press flex w-full items-center justify-between gap-2.5 rounded-[12px] border border-[#303830] bg-[#171B17] p-3 text-left hover:border-[#789575]/60 hover:bg-[#242C24] cursor-pointer"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border border-[#303830] bg-[#242C24]">
                        <Icon className="h-3.5 w-3.5 text-[#E5E8CE]" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[#F1F3ED]">
                          {ins.title}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[#9EA79D]">
                          {ins.detail}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#9EA79D]" />
                  </button>
                );
              })}
            </div>
          </div>

          <Button
            variant="secondary"
            size="md"
            onClick={() => onNavigate?.('insights')}
            className="mt-4 h-10 w-full rounded-[10px] border-[#789575]/45 bg-[#242C24] text-[#E5E8CE] hover:bg-[#2D382D]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#789575]" />
            Ask about my finances
          </Button>
        </div>

        {/* Your Goals Card */}
        <div className="flex flex-col justify-between rounded-[16px] border border-[#303830] bg-[#1C221D] p-5 lg:col-span-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-[#E5E8CE]" />
                <h2 className="text-[16px] font-semibold tracking-tight text-[#F1F3ED]">
                  Your Goals
                </h2>
              </div>
              <span className="text-[11.5px] font-medium text-[#9EA79D] tabular-nums">
                {onTrackGoals} of {goals.length} on track
              </span>
            </div>

            {goals.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-[#9EA79D]">
                No financial goals set yet.
              </p>
            ) : (
              <div className="space-y-4">
                {goals.slice(0, 4).map((goal) => {
                  const pct =
                    goal.targetAmount > 0
                      ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                      : 0;
                  const achieved = pct >= 100;
                  return (
                    <div key={goal.id} className="group space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[12.5px]">
                        <span className="truncate font-medium text-[#F1F3ED]">
                          {goal.name}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <span className="text-[11.5px] text-[#9EA79D] tabular-nums">
                            {formatCompactCurrency(goal.currentAmount, settings.currency)} /{' '}
                            {formatCompactCurrency(goal.targetAmount, settings.currency)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGoal(goal);
                              setGoalModalOpen(true);
                            }}
                            aria-label={`Edit goal ${goal.name}`}
                            className="hidden p-0.5 text-[#9EA79D] hover:text-[#F1F3ED] group-hover:inline-flex cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteGoal(goal.id)}
                            aria-label={`Delete goal ${goal.name}`}
                            className="hidden p-0.5 text-[#9EA79D] hover:text-[#F1F3ED] group-hover:inline-flex cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#242C24]">
                          <div
                            className="h-full rounded-full transition-[width] duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: pct >= 70 ? '#E5E8CE' : '#789575',
                              transitionTimingFunction: 'cubic-bezier(0.77, 0, 0.175, 1)',
                            }}
                          />
                        </div>
                        {achieved ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E5E8CE]" />
                        ) : (
                          <span className="w-8 shrink-0 text-right text-[11.5px] font-medium text-[#E5E8CE] tabular-nums">
                            {pct}%
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditingGoal(null);
              setGoalModalOpen(true);
            }}
            className="mt-4 h-9 w-full rounded-[10px]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Financial Goal
          </Button>
        </div>
      </section>

      {/* Insight Evidence Modal */}
      <Modal
        open={Boolean(selectedInsight)}
        onClose={() => setSelectedInsight(null)}
        title={selectedInsight?.title || 'Financial Insight'}
        description="Calculated directly from your recorded transactions."
      >
        {selectedInsight && (
          <div className="space-y-4">
            <p className="text-[14px] leading-relaxed text-[#F1F3ED]">
              {selectedInsight.detail}
            </p>
            <div className="rounded-[10px] border border-[#303830] bg-[#171B17] p-3.5 text-[12.5px] text-[#9EA79D]">
              <span className="font-semibold text-[#E5E8CE]">Evidence basis: </span>
              {selectedInsight.evidence}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSelectedInsight(null)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  setSelectedInsight(null);
                  onNavigate?.('insights');
                }}
              >
                Explore in AI Analyst
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Transaction Add/Edit Modal */}
      <TransactionFormModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        initial={editingTx}
        onSave={(tx) => {
          if (editingTx) onUpdateTransaction(tx);
          else onAddTransaction(tx);
          setTxModalOpen(false);
        }}
      />

      {/* Goal Add/Edit Modal */}
      <GoalFormModal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        initial={editingGoal}
        onSave={(g) => {
          onSaveGoal(g);
          setGoalModalOpen(false);
        }}
      />

      {/* CSV Importer */}
      <CSVImportModal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        mode="finance"
        existingTransactions={transactions}
        onImportTransactions={onImportTransactions}
      />
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  delta,
  suffix = '%',
  invertColor = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  delta: number | null;
  suffix?: string;
  invertColor?: boolean;
}) {
  return (
    <div className="rounded-[16px] border border-[#303830] bg-[#1C221D] p-5 transition-colors hover:border-[#424E42]">
      <div className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#303830] bg-[#242C24]">
        {icon}
      </div>
      <p className="mt-3 text-[12.5px] font-medium text-[#9EA79D]">{label}</p>
      <p className="mt-1 text-[24px] font-semibold tracking-tight text-[#F1F3ED] tabular-nums">
        {value}
      </p>
      <DeltaLine value={delta} suffix={suffix} invertColor={invertColor} />
    </div>
  );
}

function DeltaLine({
  value,
  suffix,
  invertColor = false,
}: {
  value: number | null;
  suffix: string;
  invertColor?: boolean;
}) {
  if (value === null) {
    return <p className="mt-1.5 text-[11.5px] text-[#9EA79D]">No prior period</p>;
  }
  const positive = invertColor ? value <= 0 : value >= 0;
  return (
    <p
      className={cn(
        'mt-1.5 inline-flex items-center gap-1 text-[11.5px] font-medium tabular-nums',
        positive ? 'text-[#789575]' : 'text-[#E5E8CE]'
      )}
    >
      {value >= 0 ? (
        <ArrowUpRight className="h-3 w-3" />
      ) : (
        <ArrowDownRight className="h-3 w-3" />
      )}
      <span>
        {value >= 0 ? '+' : ''}
        {value}
        {suffix}
      </span>
    </p>
  );
}

function TransactionFormModal({
  open,
  onClose,
  initial,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  initial: Transaction | null;
  onSave: (tx: Transaction) => void;
}) {
  const [date, setDate] = React.useState(getTodayISO());
  const [description, setDescription] = React.useState('');
  const [type, setType] = React.useState<TransactionType>('expense');
  const [category, setCategory] = React.useState<string>('Groceries');
  const [amount, setAmount] = React.useState('');
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (open) {
      setError('');
      if (initial) {
        setDate(initial.date);
        setDescription(initial.description);
        setType(initial.type);
        setCategory(initial.category);
        setAmount(String(initial.amount));
      } else {
        setDate(getTodayISO());
        setDescription('');
        setType('expense');
        setCategory('Groceries');
        setAmount('');
      }
    }
  }, [open, initial]);

  const categories =
    type === 'income' ? FINANCE_INCOME_CATEGORIES : FINANCE_EXPENSE_CATEGORIES;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDesc = sanitizeText(description, 120);
    const numAmt = Number(amount);
    if (!date) return setError('Please select a date.');
    if (!cleanDesc) return setError('Please enter a description.');
    if (Number.isNaN(numAmt) || numAmt <= 0) {
      return setError('Amount must be greater than zero.');
    }

    onSave({
      id: initial?.id || generateId('tx'),
      date,
      description: cleanDesc,
      category,
      type,
      amount: Number(numAmt.toFixed(2)),
      source: initial?.source === 'csv' ? 'csv' : 'manual',
      sourceRef: initial?.sourceRef,
      createdAt: initial?.createdAt || new Date().toISOString(),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit Transaction' : 'Add Transaction'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="tx-type">Type</Label>
            <Select
              id="tx-type"
              value={type}
              onChange={(e) => {
                const nextType = e.target.value as TransactionType;
                setType(nextType);
                setCategory(
                  nextType === 'income'
                    ? FINANCE_INCOME_CATEGORIES[0]
                    : FINANCE_EXPENSE_CATEGORIES[0]
                );
              }}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="tx-date">Date</Label>
            <Input
              id="tx-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
        </div>

        <div>
          <Label htmlFor="tx-desc">Description</Label>
          <Input
            id="tx-desc"
            placeholder="e.g. Trader Joe’s Groceries"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="tx-cat">Category</Label>
            <Select
              id="tx-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="tx-amt">Amount</Label>
            <Input
              id="tx-amt"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
        </div>

        {error && <p className="text-[12px] font-medium text-[#E5E8CE]">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{initial ? 'Save Changes' : 'Add Transaction'}</Button>
        </div>
      </form>
    </Modal>
  );
}

function GoalFormModal({
  open,
  onClose,
  initial,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  initial: FinancialGoal | null;
  onSave: (goal: FinancialGoal) => void;
}) {
  const [name, setName] = React.useState('');
  const [currentAmount, setCurrentAmount] = React.useState('0');
  const [targetAmount, setTargetAmount] = React.useState('5000');
  const [targetDate, setTargetDate] = React.useState('2027-06-01');

  React.useEffect(() => {
    if (open) {
      if (initial) {
        setName(initial.name);
        setCurrentAmount(String(initial.currentAmount));
        setTargetAmount(String(initial.targetAmount));
        setTargetDate(initial.targetDate);
      } else {
        setName('');
        setCurrentAmount('0');
        setTargetAmount('5000');
        setTargetDate('2027-06-01');
      }
    }
  }, [open, initial]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(name, 80);
    const cur = Math.max(0, Number(currentAmount) || 0);
    const tgt = Number(targetAmount);
    if (!cleanName || Number.isNaN(tgt) || tgt <= 0) return;

    onSave({
      id: initial?.id || generateId('g'),
      name: cleanName,
      currentAmount: Number(cur.toFixed(2)),
      targetAmount: Number(tgt.toFixed(2)),
      targetDate,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit Financial Goal' : 'Add Financial Goal'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="g-name">Goal Name</Label>
          <Input
            id="g-name"
            placeholder="e.g. Build emergency fund"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="g-cur">Current Progress</Label>
            <Input
              id="g-cur"
              type="number"
              min="0"
              step="1"
              value={currentAmount}
              onChange={(e) => setCurrentAmount(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="g-tgt">Target Amount</Label>
            <Input
              id="g-tgt"
              type="number"
              min="1"
              step="1"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              required
            />
          </div>
        </div>
        <div>
          <Label htmlFor="g-date">Target Date</Label>
          <Input
            id="g-date"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            required
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{initial ? 'Save Goal' : 'Add Goal'}</Button>
        </div>
      </form>
    </Modal>
  );
}
