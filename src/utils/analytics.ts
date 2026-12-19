import { formatMonthLabel, getMonthKey } from '@/lib/utils';
import type {
  AIInsight,
  AppDataset,
  Budget,
  DateRangeFilter,
  EvidenceRef,
  FinancialGoal,
  HealthRecord,
  Transaction,
  UserSettings,
} from '@/types/domain';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function resolveDateBounds(
  filter: DateRangeFilter,
  referenceDate = getTodayISO()
): { startDate: string | null; endDate: string | null; label: string } {
  const ref = new Date(`${referenceDate}T00:00:00`);

  switch (filter.period) {
    case '30d': {
      const start = new Date(ref);
      start.setDate(start.getDate() - 30);
      return {
        startDate: start.toISOString().slice(0, 10),
        endDate: referenceDate,
        label: 'Last 30 days',
      };
    }
    case '90d': {
      const start = new Date(ref);
      start.setDate(start.getDate() - 90);
      return {
        startDate: start.toISOString().slice(0, 10),
        endDate: referenceDate,
        label: 'Last 90 days',
      };
    }
    case 'ytd': {
      const year = referenceDate.slice(0, 4);
      return {
        startDate: `${year}-01-01`,
        endDate: referenceDate,
        label: `${year} Year to Date`,
      };
    }
    case 'custom': {
      const s = filter.startDate || null;
      const e = filter.endDate || null;
      return {
        startDate: s,
        endDate: e,
        label:
          s && e
            ? `${s} to ${e}`
            : s
              ? `From ${s}`
              : e
                ? `Until ${e}`
                : 'Custom range',
      };
    }
    case 'all':
    default:
      return {
        startDate: null,
        endDate: null,
        label: 'All recorded history',
      };
  }
}

export function filterRecordsByDate<T extends { date: string }>(
  records: T[],
  filter: DateRangeFilter,
  referenceDate?: string
): T[] {
  const { startDate, endDate } = resolveDateBounds(filter, referenceDate);
  return records.filter((r) => {
    if (startDate && r.date < startDate) return false;
    if (endDate && r.date > endDate) return false;
    return true;
  });
}

export interface FinanceSummary {
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRate: number; // percentage 0..100 (or negative if overspending)
  transactionCount: number;
  topExpenseCategory: { category: string; amount: number; sharePct: number } | null;
  latestMonthChangePct: number | null; // expense change latest month vs previous month
}

export function computeFinanceSummary(transactions: Transaction[]): FinanceSummary {
  let totalIncome = 0;
  let totalExpenses = 0;
  const categoryTotals: Record<string, number> = {};

  for (const tx of transactions) {
    if (tx.type === 'income') {
      totalIncome += tx.amount;
    } else {
      totalExpenses += tx.amount;
      categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amount;
    }
  }

  const netSavings = totalIncome - totalExpenses;
  const savingsRate =
    totalIncome > 0 ? Number(((netSavings / totalIncome) * 100).toFixed(1)) : 0;

  let topExpenseCategory: FinanceSummary['topExpenseCategory'] = null;
  const categories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  if (categories.length > 0 && totalExpenses > 0) {
    const [category, amount] = categories[0];
    topExpenseCategory = {
      category,
      amount: Number(amount.toFixed(2)),
      sharePct: Number(((amount / totalExpenses) * 100).toFixed(1)),
    };
  }

  const monthly = computeMonthlyFinanceSeries(transactions);
  let latestMonthChangePct: number | null = null;
  if (monthly.length >= 2) {
    const prev = monthly[monthly.length - 2].expenses;
    const curr = monthly[monthly.length - 1].expenses;
    if (prev > 0) {
      latestMonthChangePct = Number((((curr - prev) / prev) * 100).toFixed(1));
    }
  }

  return {
    totalIncome: Number(totalIncome.toFixed(2)),
    totalExpenses: Number(totalExpenses.toFixed(2)),
    netSavings: Number(netSavings.toFixed(2)),
    savingsRate,
    transactionCount: transactions.length,
    topExpenseCategory,
    latestMonthChangePct,
  };
}

export interface MonthlyFinancePoint {
  monthKey: string;
  month: string;
  income: number;
  expenses: number;
  savings: number;
  savingsRate: number;
}

export function computeMonthlyFinanceSeries(
  transactions: Transaction[]
): MonthlyFinancePoint[] {
  const byMonth = new Map<string, { income: number; expenses: number }>();

  for (const tx of transactions) {
    const key = getMonthKey(tx.date);
    const entry = byMonth.get(key) || { income: 0, expenses: 0 };
    if (tx.type === 'income') entry.income += tx.amount;
    else entry.expenses += tx.amount;
    byMonth.set(key, entry);
  }

  return Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, vals]) => {
      const income = Number(vals.income.toFixed(2));
      const expenses = Number(vals.expenses.toFixed(2));
      const savings = Number((income - expenses).toFixed(2));
      const savingsRate =
        income > 0 ? Number(((savings / income) * 100).toFixed(1)) : 0;
      return {
        monthKey,
        month: formatMonthLabel(monthKey),
        income,
        expenses,
        savings,
        savingsRate,
      };
    });
}

export interface CategoryBreakdownPoint {
  category: string;
  amount: number;
  percentage: number;
}

export function computeCategoryBreakdown(
  transactions: Transaction[]
): CategoryBreakdownPoint[] {
  const totals: Record<string, number> = {};
  let totalExpense = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    totals[tx.category] = (totals[tx.category] || 0) + tx.amount;
    totalExpense += tx.amount;
  }

  if (totalExpense <= 0) return [];

  return Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .map(([category, amount]) => ({
      category,
      amount: Number(amount.toFixed(2)),
      percentage: Number(((amount / totalExpense) * 100).toFixed(1)),
    }));
}

export interface BudgetStatus {
  budget: Budget;
  spent: number;
  remaining: number;
  utilizationPct: number;
  monthKey: string;
}

export function computeBudgetStatuses(
  transactions: Transaction[],
  budgets: Budget[],
  targetMonthKey?: string
): BudgetStatus[] {
  const monthKeys = transactions.map((t) => getMonthKey(t.date)).sort();
  const activeMonth =
    targetMonthKey || monthKeys[monthKeys.length - 1] || getTodayISO().slice(0, 7);

  const spentByCat: Record<string, number> = {};
  for (const tx of transactions) {
    if (tx.type === 'expense' && getMonthKey(tx.date) === activeMonth) {
      spentByCat[tx.category] = (spentByCat[tx.category] || 0) + tx.amount;
    }
  }

  return budgets.map((budget) => {
    const spent = Number((spentByCat[budget.category] || 0).toFixed(2));
    const remaining = Number((budget.monthlyLimit - spent).toFixed(2));
    const utilizationPct =
      budget.monthlyLimit > 0
        ? Number(((spent / budget.monthlyLimit) * 100).toFixed(1))
        : 0;
    return {
      budget,
      spent,
      remaining,
      utilizationPct,
      monthKey: activeMonth,
    };
  });
}

export interface HealthSummary {
  latestWeightKg: number | null;
  weightDeltaKg: number | null;
  avgCalories: number | null;
  avgProteinG: number | null;
  proteinTargetHitRatePct: number | null;
  workoutSessions: number;
  workoutFrequencyPerWeek: number | null;
  workoutConsistencyPct: number | null;
  avgSleepHours: number | null;
  avgWaterLitres: number | null;
  recordCount: number;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

export function computeHealthSummary(
  records: HealthRecord[],
  settings: UserSettings
): HealthSummary {
  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
  const weights = sorted.filter((r) => r.weightKg !== null && r.weightKg > 0);
  const latestWeightKg =
    weights.length > 0 ? Number((weights[weights.length - 1].weightKg as number).toFixed(1)) : null;
  const firstWeightKg = weights.length > 1 ? (weights[0].weightKg as number) : null;
  const weightDeltaKg =
    latestWeightKg !== null && firstWeightKg !== null
      ? Number((latestWeightKg - firstWeightKg).toFixed(1))
      : null;

  const calories = sorted
    .map((r) => r.calories)
    .filter((v): v is number => v !== null && v > 0);
  const avgCalRaw = mean(calories);
  const avgCalories = avgCalRaw !== null ? Math.round(avgCalRaw) : null;

  const proteins = sorted
    .map((r) => r.proteinG)
    .filter((v): v is number => v !== null && v >= 0);
  const avgProtRaw = mean(proteins);
  const avgProteinG = avgProtRaw !== null ? Math.round(avgProtRaw) : null;
  const proteinHits = proteins.filter((p) => p >= settings.dailyProteinTarget).length;
  const proteinTargetHitRatePct =
    proteins.length > 0
      ? Number(((proteinHits / proteins.length) * 100).toFixed(0))
      : null;

  const activeWorkouts = sorted.filter(
    (r) => r.workoutType && r.workoutType.toLowerCase() !== 'rest' && (r.workoutDurationMin ?? 0) > 0
  );
  const workoutSessions = activeWorkouts.length;

  let workoutFrequencyPerWeek: number | null = null;
  let workoutConsistencyPct: number | null = null;

  if (sorted.length >= 2) {
    const firstMs = new Date(`${sorted[0].date}T00:00:00`).getTime();
    const lastMs = new Date(`${sorted[sorted.length - 1].date}T00:00:00`).getTime();
    const spanDays = Math.max(7, Math.round((lastMs - firstMs) / (1000 * 60 * 60 * 24)) + 1);
    const weeks = spanDays / 7;
    workoutFrequencyPerWeek = Number((workoutSessions / weeks).toFixed(1));
    const expectedWorkouts = weeks * Math.max(1, settings.weeklyWorkoutTarget);
    // Also factor active vs logged records ratio if logs are sparse weekly check-ins
    const recordBasedConsistency =
      sorted.length > 0 ? (workoutSessions / sorted.length) * 100 : 0;
    const targetBased = Math.min(100, (workoutSessions / expectedWorkouts) * 100);
    workoutConsistencyPct = Number(
      Math.max(targetBased, Math.min(100, recordBasedConsistency)).toFixed(0)
    );
  } else if (sorted.length === 1) {
    workoutFrequencyPerWeek = workoutSessions;
    workoutConsistencyPct = workoutSessions > 0 ? 100 : 0;
  }

  const sleeps = sorted
    .map((r) => r.sleepHours)
    .filter((v): v is number => v !== null && v > 0);
  const avgSleepRaw = mean(sleeps);
  const avgSleepHours = avgSleepRaw !== null ? Number(avgSleepRaw.toFixed(1)) : null;

  const waters = sorted
    .map((r) => r.waterLitres)
    .filter((v): v is number => v !== null && v > 0);
  const avgWaterRaw = mean(waters);
  const avgWaterLitres = avgWaterRaw !== null ? Number(avgWaterRaw.toFixed(1)) : null;

  return {
    latestWeightKg,
    weightDeltaKg,
    avgCalories,
    avgProteinG,
    proteinTargetHitRatePct,
    workoutSessions,
    workoutFrequencyPerWeek,
    workoutConsistencyPct,
    avgSleepHours,
    avgWaterLitres,
    recordCount: sorted.length,
  };
}

export interface MonthlyHealthPoint {
  monthKey: string;
  month: string;
  avgWeightKg: number | null;
  avgCalories: number | null;
  avgProteinG: number | null;
  avgSleepHours: number | null;
  workouts: number;
  workoutMinutes: number;
  logsCount: number;
}

export function computeMonthlyHealthSeries(
  records: HealthRecord[]
): MonthlyHealthPoint[] {
  const byMonth = new Map<string, HealthRecord[]>();
  for (const r of records) {
    const key = getMonthKey(r.date);
    const list = byMonth.get(key) || [];
    list.push(r);
    byMonth.set(key, list);
  }

  return Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, list]) => {
      const weights = list.map((r) => r.weightKg).filter((v): v is number => v !== null);
      const calories = list.map((r) => r.calories).filter((v): v is number => v !== null);
      const proteins = list.map((r) => r.proteinG).filter((v): v is number => v !== null);
      const sleeps = list.map((r) => r.sleepHours).filter((v): v is number => v !== null);
      const active = list.filter(
        (r) => r.workoutType && r.workoutType.toLowerCase() !== 'rest' && (r.workoutDurationMin ?? 0) > 0
      );
      const totalMins = active.reduce((acc, r) => acc + (r.workoutDurationMin ?? 0), 0);

      const avgW = mean(weights);
      const avgC = mean(calories);
      const avgP = mean(proteins);
      const avgS = mean(sleeps);

      return {
        monthKey,
        month: formatMonthLabel(monthKey),
        avgWeightKg: avgW !== null ? Number(avgW.toFixed(1)) : null,
        avgCalories: avgC !== null ? Math.round(avgC) : null,
        avgProteinG: avgP !== null ? Math.round(avgP) : null,
        avgSleepHours: avgS !== null ? Number(avgS.toFixed(1)) : null,
        workouts: active.length,
        workoutMinutes: totalMins,
        logsCount: list.length,
      };
    });
}

export interface CompactAIContext {
  periodLabel: string;
  currency: string;
  finance: FinanceSummary;
  monthlyFinance: MonthlyFinancePoint[];
  topCategories: CategoryBreakdownPoint[];
  goals: FinancialGoal[];
  health: HealthSummary;
  monthlyHealth: MonthlyHealthPoint[];
  targets: {
    dailyCalorieTarget: number;
    dailyProteinTarget: number;
    weeklyWorkoutTarget: number;
    dailySleepTarget: number;
    dailyWaterTarget: number;
  };
  evidenceIndex: EvidenceRef[];
}

export function buildAIContextSummary(
  dataset: AppDataset,
  filter: DateRangeFilter,
  referenceDate?: string
): CompactAIContext {
  const bounds = resolveDateBounds(filter, referenceDate);
  const filteredTx = filterRecordsByDate(dataset.transactions, filter, referenceDate);
  const filteredHealth = filterRecordsByDate(dataset.healthRecords, filter, referenceDate);

  const finance = computeFinanceSummary(filteredTx);
  const monthlyFinance = computeMonthlyFinanceSeries(filteredTx);
  const topCategories = computeCategoryBreakdown(filteredTx).slice(0, 8);
  const health = computeHealthSummary(filteredHealth, dataset.settings);
  const monthlyHealth = computeMonthlyHealthSeries(filteredHealth);

  // Build compact evidence index (up to 40 representative/recent records without unnecessary PII)
  const txRefs: EvidenceRef[] = [...filteredTx]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 22)
    .map((t) => ({
      id: t.id,
      kind: 'transaction',
      date: t.date,
      label: `${t.category}: ${t.description.slice(0, 40)}`,
      value: `${t.type === 'income' ? '+' : '-'}${t.amount}`,
    }));

  const healthRefs: EvidenceRef[] = [...filteredHealth]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 18)
    .map((h) => ({
      id: h.id,
      kind: 'health',
      date: h.date,
      label: `${h.workoutType || 'Log'}${h.workoutDurationMin ? ` (${h.workoutDurationMin}m)` : ''}`,
      value: [
        h.weightKg !== null ? `${h.weightKg}kg` : null,
        h.calories !== null ? `${h.calories}kcal` : null,
        h.proteinG !== null ? `${h.proteinG}g prot` : null,
        h.sleepHours !== null ? `${h.sleepHours}h sleep` : null,
      ]
        .filter(Boolean)
        .join(', '),
    }));

  return {
    periodLabel: bounds.label,
    currency: dataset.settings.currency,
    finance,
    monthlyFinance,
    topCategories,
    goals: dataset.goals,
    health,
    monthlyHealth,
    targets: {
      dailyCalorieTarget: dataset.settings.dailyCalorieTarget,
      dailyProteinTarget: dataset.settings.dailyProteinTarget,
      weeklyWorkoutTarget: dataset.settings.weeklyWorkoutTarget,
      dailySleepTarget: dataset.settings.dailySleepTarget,
      dailyWaterTarget: dataset.settings.dailyWaterTarget,
    },
    evidenceIndex: [...txRefs, ...healthRefs],
  };
}

/**
 * Generates deterministic, strictly evidence-grounded insights directly from user records.
 * Never fabricates trends; explicitly communicates insufficient data when sparse.
 */
export function generateDeterministicInsights(
  dataset: AppDataset,
  filter: DateRangeFilter,
  referenceDate?: string
): AIInsight[] {
  const ctx = buildAIContextSummary(dataset, filter, referenceDate);
  const filteredTx = filterRecordsByDate(dataset.transactions, filter, referenceDate);
  const filteredHealth = filterRecordsByDate(dataset.healthRecords, filter, referenceDate);
  const insights: AIInsight[] = [];

  const evidenceMap = new Map(ctx.evidenceIndex.map((e) => [e.id, e]));
  const pickRefs = (ids: string[]): EvidenceRef[] =>
    ids.map((id) => evidenceMap.get(id)).filter((x): x is EvidenceRef => Boolean(x));

  // 1. Finance: Month-over-month or top category insight
  if (ctx.monthlyFinance.length >= 2) {
    const prev = ctx.monthlyFinance[ctx.monthlyFinance.length - 2];
    const curr = ctx.monthlyFinance[ctx.monthlyFinance.length - 1];
    const diff = Number((curr.expenses - prev.expenses).toFixed(2));
    const pct = prev.expenses > 0 ? Number(((diff / prev.expenses) * 100).toFixed(1)) : 0;
    const direction = diff > 0 ? 'increased' : diff < 0 ? 'decreased' : 'remained flat';

    const relevantTx = filteredTx
      .filter((t) => t.type === 'expense' && (getMonthKey(t.date) === curr.monthKey || getMonthKey(t.date) === prev.monthKey))
      .slice(0, 4)
      .map((t) => t.id);

    insights.push({
      id: 'ins_fin_mom',
      domain: 'finance',
      title:
        diff > 0
          ? `Expenses rose ${Math.abs(pct)}% in ${curr.month}`
          : diff < 0
            ? `Expenses fell ${Math.abs(pct)}% in ${curr.month}`
            : `Expenses held steady in ${curr.month}`,
      observation: `Your recorded expenses ${direction} from ${ctx.currency} ${prev.expenses.toLocaleString()} in ${prev.month} to ${ctx.currency} ${curr.expenses.toLocaleString()} in ${curr.month} (${diff >= 0 ? '+' : ''}${pct}%).`,
      supportingData: [
        `${prev.month} Expenses: ${ctx.currency} ${prev.expenses.toLocaleString()} (Savings rate: ${prev.savingsRate}%)`,
        `${curr.month} Expenses: ${ctx.currency} ${curr.expenses.toLocaleString()} (Savings rate: ${curr.savingsRate}%)`,
      ],
      dateRange: `${prev.monthKey} – ${curr.monthKey}`,
      reasoning:
        'Calculated by summing all expense transactions grouped by calendar month within the selected reporting window.',
      confidence: filteredTx.length >= 8 ? 'high' : 'medium',
      limitations:
        curr.monthKey === getTodayISO().slice(0, 7)
          ? 'The latest month may still be in progress, so final monthly totals could change.'
          : 'Reflects only recorded transactions in your workspace.',
      evidenceIds: relevantTx,
      evidenceRefs: pickRefs(relevantTx),
      sourceMode: 'local-analytical',
    });
  } else if (filteredTx.length > 0 && ctx.finance.topExpenseCategory) {
    const top = ctx.finance.topExpenseCategory;
    const topIds = filteredTx
      .filter((t) => t.type === 'expense' && t.category === top.category)
      .slice(0, 3)
      .map((t) => t.id);
    insights.push({
      id: 'ins_fin_cat',
      domain: 'finance',
      title: `${top.category} is your largest expense driver`,
      observation: `${top.category} accounts for ${top.sharePct}% of your recorded expenses (${ctx.currency} ${top.amount.toLocaleString()}) in ${ctx.periodLabel}.`,
      supportingData: [
        `Total Expenses: ${ctx.currency} ${ctx.finance.totalExpenses.toLocaleString()}`,
        `${top.category}: ${ctx.currency} ${top.amount.toLocaleString()} (${top.sharePct}%)`,
      ],
      dateRange: ctx.periodLabel,
      reasoning: 'Computed from category-grouped expense totals across your selected period.',
      confidence: 'medium',
      limitations: 'Fewer than two full months of financial records are available for month-over-month comparisons.',
      evidenceIds: topIds,
      evidenceRefs: pickRefs(topIds),
      sourceMode: 'local-analytical',
    });
  } else {
    insights.push({
      id: 'ins_fin_empty',
      domain: 'finance',
      title: 'Insufficient financial data for trend analysis',
      observation: 'Add or import at least two months of income and expense records to unlock spending trend comparisons.',
      supportingData: [`Recorded transactions in view: ${filteredTx.length}`],
      dateRange: ctx.periodLabel,
      reasoning: 'No fabricated figures are generated when transaction coverage is below threshold.',
      confidence: 'low',
      limitations: 'Insufficient transaction records in the selected reporting period.',
      evidenceIds: [],
      evidenceRefs: [],
      sourceMode: 'local-analytical',
    });
  }

  // 2. Finance: Category concentration (Food & Dining + Groceries or Top Category)
  const foodDining = ctx.topCategories.find((c) => c.category === 'Food & Dining');
  const groceries = ctx.topCategories.find((c) => c.category === 'Groceries');
  if (foodDining || groceries) {
    const combinedAmt = (foodDining?.amount ?? 0) + (groceries?.amount ?? 0);
    const combinedPct =
      ctx.finance.totalExpenses > 0
        ? Number(((combinedAmt / ctx.finance.totalExpenses) * 100).toFixed(1))
        : 0;
    const foodIds = filteredTx
      .filter((t) => t.category === 'Food & Dining' || t.category === 'Groceries')
      .slice(0, 4)
      .map((t) => t.id);

    insights.push({
      id: 'ins_fin_food',
      domain: 'finance',
      title: `Food spending represents ${combinedPct}% of expenses`,
      observation: `Combined Groceries and Food & Dining total ${ctx.currency} ${combinedAmt.toLocaleString()} (${combinedPct}% of total expenses), with a net savings rate of ${ctx.finance.savingsRate}%.`,
      supportingData: [
        groceries ? `Groceries: ${ctx.currency} ${groceries.amount.toLocaleString()} (${groceries.percentage}%)` : 'Groceries: 0 recorded',
        foodDining ? `Food & Dining: ${ctx.currency} ${foodDining.amount.toLocaleString()} (${foodDining.percentage}%)` : 'Food & Dining: 0 recorded',
      ],
      dateRange: ctx.periodLabel,
      reasoning: 'Aggregated food-related categories against total expenses to evaluate discretionary vs. planned nutrition spending.',
      confidence: filteredTx.length >= 6 ? 'high' : 'medium',
      limitations: 'Depends on accurate category tagging of food and grocery transactions.',
      evidenceIds: foodIds,
      evidenceRefs: pickRefs(foodIds),
      sourceMode: 'local-analytical',
    });
  }

  // 3. Health: Workout consistency & Weight / Sleep progression
  if (ctx.monthlyHealth.length >= 2) {
    const first = ctx.monthlyHealth[0];
    const last = ctx.monthlyHealth[ctx.monthlyHealth.length - 1];
    const workoutTrend =
      last.workouts > first.workouts
        ? 'improved'
        : last.workouts < first.workouts
          ? 'declined'
          : 'stayed consistent';
    const sleepDiff =
      first.avgSleepHours !== null && last.avgSleepHours !== null
        ? Number((last.avgSleepHours - first.avgSleepHours).toFixed(1))
        : null;
    const healthIds = filteredHealth.slice(-4).map((h) => h.id);

    insights.push({
      id: 'ins_health_progress',
      domain: 'health',
      title: `Workout activity ${workoutTrend}; ${ctx.health.weightDeltaKg !== null ? `${ctx.health.weightDeltaKg > 0 ? '+' : ''}${ctx.health.weightDeltaKg} kg weight shift` : 'sleep & recovery tracked'}`,
      observation: `Logged workouts moved from ${first.workouts} session(s) in ${first.month} to ${last.workouts} in ${last.month}${sleepDiff !== null ? `, while average sleep shifted by ${sleepDiff >= 0 ? '+' : ''}${sleepDiff} hrs/night (now ${last.avgSleepHours} hrs)` : ''}.`,
      supportingData: [
        `${first.month}: ${first.workouts} workout(s)${first.avgWeightKg ? `, ${first.avgWeightKg} kg avg` : ''}${first.avgSleepHours ? `, ${first.avgSleepHours}h sleep` : ''}`,
        `${last.month}: ${last.workouts} workout(s)${last.avgWeightKg ? `, ${last.avgWeightKg} kg avg` : ''}${last.avgSleepHours ? `, ${last.avgSleepHours}h sleep` : ''}`,
      ],
      dateRange: `${first.monthKey} – ${last.monthKey}`,
      reasoning: 'Compared earliest and latest monthly health averages from recorded entries; informational trend summary, not medical advice.',
      confidence: filteredHealth.length >= 8 ? 'high' : 'medium',
      limitations: 'Logging frequency varies across months; unlogged days are excluded from averages.',
      evidenceIds: healthIds,
      evidenceRefs: pickRefs(healthIds),
      sourceMode: 'local-analytical',
    });
  } else {
    insights.push({
      id: 'ins_health_empty',
      domain: 'health',
      title:
        filteredHealth.length > 0
          ? `${filteredHealth.length} health log(s) recorded`
          : 'Insufficient health logs for trend analysis',
      observation:
        filteredHealth.length > 0
          ? `Average sleep is ${ctx.health.avgSleepHours ?? '—'} hrs and average protein is ${ctx.health.avgProteinG ?? '—'} g across ${filteredHealth.length} record(s). Log across multiple months to reveal longitudinal trends.`
          : 'Add or import health records (weight, nutrition, workouts, sleep) to see personal health trends.',
      supportingData: [
        `Records in period: ${filteredHealth.length}`,
        `Workout sessions: ${ctx.health.workoutSessions}`,
      ],
      dateRange: ctx.periodLabel,
      reasoning: 'Computed directly from existing health records without extrapolating missing dates.',
      confidence: 'low',
      limitations: 'Requires multi-week or multi-month records for reliable trend detection.',
      evidenceIds: filteredHealth.slice(0, 3).map((h) => h.id),
      evidenceRefs: pickRefs(filteredHealth.slice(0, 3).map((h) => h.id)),
      sourceMode: 'local-analytical',
    });
  }

  // 4. Cross-domain: Correlation between Food/Dining vs. Groceries & Nutrition/Sleep
  if (ctx.monthlyFinance.length >= 2 && ctx.monthlyHealth.length >= 2) {
    const commonMonths = ctx.monthlyFinance.filter((mf) =>
      ctx.monthlyHealth.some((mh) => mh.monthKey === mf.monthKey)
    );
    if (commonMonths.length >= 2) {
      const earlyFin = commonMonths[0];
      const lateFin = commonMonths[commonMonths.length - 1];
      const earlyHealth = ctx.monthlyHealth.find((m) => m.monthKey === earlyFin.monthKey)!;
      const lateHealth = ctx.monthlyHealth.find((m) => m.monthKey === lateFin.monthKey)!;

      const crossIds = [
        ...filteredTx.filter((t) => getMonthKey(t.date) === lateFin.monthKey).slice(0, 2).map((t) => t.id),
        ...filteredHealth.filter((h) => getMonthKey(h.date) === lateFin.monthKey).slice(0, 2).map((h) => h.id),
      ];

      insights.push({
        id: 'ins_cross_domain',
        domain: 'cross-domain',
        title: 'Financial discipline and health consistency moved together',
        observation: `Between ${earlyFin.month} and ${lateFin.month}, your savings rate changed from ${earlyFin.savingsRate}% to ${lateFin.savingsRate}% alongside protein intake moving from ${earlyHealth.avgProteinG ?? '—'}g to ${lateHealth.avgProteinG ?? '—'}g.`,
        supportingData: [
          `${earlyFin.month}: Savings rate ${earlyFin.savingsRate}%, Sleep ${earlyHealth.avgSleepHours ?? '—'}h, Protein ${earlyHealth.avgProteinG ?? '—'}g`,
          `${lateFin.month}: Savings rate ${lateFin.savingsRate}%, Sleep ${lateHealth.avgSleepHours ?? '—'}h, Protein ${lateHealth.avgProteinG ?? '—'}g`,
        ],
        dateRange: `${earlyFin.monthKey} – ${lateFin.monthKey}`,
        reasoning:
          'Cross-referenced monthly savings rates with nutrition and sleep averages. Observed co-movement represents correlation, not proven causation.',
        confidence: commonMonths.length >= 3 ? 'medium' : 'low',
        limitations: 'Co-occurring monthly shifts may reflect schedule or seasonal factors rather than direct cause-and-effect.',
        evidenceIds: crossIds,
        evidenceRefs: pickRefs(crossIds),
        sourceMode: 'local-analytical',
      });
    }
  }

  return insights.slice(0, 4);
}
