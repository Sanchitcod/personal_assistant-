import { describe, expect, it } from 'vitest';
import { createDemoDataset, createEmptyDataset } from '../src/data/demoData';
import { sanitizeText } from '../src/lib/utils';
import { LocalStorageAdapter } from '../src/services/storage';
import type { HealthRecord, Transaction } from '../src/types/domain';
import {
  buildAIContextSummary,
  computeBudgetStatuses,
  computeCategoryBreakdown,
  computeFinanceSummary,
  computeHealthSummary,
  computeMonthlyFinanceSeries,
  filterRecordsByDate,
  generateDeterministicInsights,
} from '../src/utils/analytics';
import {
  autoDetectFinanceMapping,
  autoDetectHealthMapping,
  normalizeDateString,
  parseCSVString,
  validateFinanceCSVRows,
  validateHealthCSVRows,
} from '../src/utils/csv';

describe('Financial Calculations', () => {
  const sampleTx: Transaction[] = [
    {
      id: 'tx1',
      date: '2026-10-01',
      description: 'Salary',
      category: 'Salary',
      type: 'income',
      amount: 4000,
      source: 'manual',
      createdAt: '2026-10-01T00:00:00Z',
    },
    {
      id: 'tx2',
      date: '2026-10-05',
      description: 'Rent',
      category: 'Housing',
      type: 'expense',
      amount: 1200,
      source: 'manual',
      createdAt: '2026-10-05T00:00:00Z',
    },
    {
      id: 'tx3',
      date: '2026-10-12',
      description: 'Groceries',
      category: 'Groceries',
      type: 'expense',
      amount: 300,
      source: 'manual',
      createdAt: '2026-10-12T00:00:00Z',
    },
    {
      id: 'tx4',
      date: '2026-11-01',
      description: 'Salary',
      category: 'Salary',
      type: 'income',
      amount: 4000,
      source: 'manual',
      createdAt: '2026-11-01T00:00:00Z',
    },
    {
      id: 'tx5',
      date: '2026-11-10',
      description: 'Rent',
      category: 'Housing',
      type: 'expense',
      amount: 1200,
      source: 'manual',
      createdAt: '2026-11-10T00:00:00Z',
    },
  ];

  it('computes income, expenses, net savings, savings rate, and month-over-month change accurately', () => {
    const summary = computeFinanceSummary(sampleTx);
    expect(summary.totalIncome).toBe(8000);
    expect(summary.totalExpenses).toBe(2700);
    expect(summary.netSavings).toBe(5300);
    expect(summary.savingsRate).toBe(66.3);
    expect(summary.topExpenseCategory?.category).toBe('Housing');
    expect(summary.topExpenseCategory?.amount).toBe(2400);
    // Nov expenses (1200) vs Oct expenses (1500) => -20%
    expect(summary.latestMonthChangePct).toBe(-20);
  });

  it('computes monthly series and category breakdown percentages totaling ~100%', () => {
    const monthly = computeMonthlyFinanceSeries(sampleTx);
    expect(monthly).toHaveLength(2);
    expect(monthly[0].monthKey).toBe('2026-10');
    expect(monthly[0].savings).toBe(2500);

    const breakdown = computeCategoryBreakdown(sampleTx);
    const totalPct = breakdown.reduce((acc, c) => acc + c.percentage, 0);
    expect(Math.round(totalPct)).toBe(100);
  });

  it('computes budget utilization for the active month', () => {
    const statuses = computeBudgetStatuses(
      sampleTx,
      [{ id: 'b1', category: 'Housing', monthlyLimit: 1000 }],
      '2026-11'
    );
    expect(statuses[0].spent).toBe(1200);
    expect(statuses[0].remaining).toBe(-200);
    expect(statuses[0].utilizationPct).toBe(120);
  });
});

describe('Health Calculations', () => {
  const demo = createDemoDataset();

  it('calculates weight shift, average calories, protein hit rate, workouts, and sleep', () => {
    const records: HealthRecord[] = [
      {
        id: 'h1',
        date: '2026-11-01',
        weightKg: 75.0,
        calories: 2200,
        proteinG: 140,
        workoutType: 'Strength',
        workoutDurationMin: 50,
        sleepHours: 7.0,
        waterLitres: 2.5,
        source: 'manual',
        createdAt: '2026-11-01T00:00:00Z',
      },
      {
        id: 'h2',
        date: '2026-11-08',
        weightKg: 74.2,
        calories: 2400,
        proteinG: 120,
        workoutType: 'Rest',
        workoutDurationMin: 0,
        sleepHours: 8.0,
        waterLitres: 3.0,
        source: 'manual',
        createdAt: '2026-11-08T00:00:00Z',
      },
    ];

    const summary = computeHealthSummary(records, demo.settings);
    expect(summary.latestWeightKg).toBe(74.2);
    expect(summary.weightDeltaKg).toBe(-0.8);
    expect(summary.avgCalories).toBe(2300);
    expect(summary.avgProteinG).toBe(130);
    // Target is 135g -> 1 of 2 days hit => 50%
    expect(summary.proteinTargetHitRatePct).toBe(50);
    expect(summary.workoutSessions).toBe(1);
    expect(summary.avgSleepHours).toBe(7.5);
    expect(summary.avgWaterLitres).toBe(2.8);
  });

  it('handles empty health logs gracefully with nulls', () => {
    const summary = computeHealthSummary([], demo.settings);
    expect(summary.latestWeightKg).toBeNull();
    expect(summary.avgCalories).toBeNull();
    expect(summary.workoutSessions).toBe(0);
    expect(summary.avgSleepHours).toBeNull();
  });
});

describe('CSV Parsing, Validation & Duplicate Detection', () => {
  it('parses finance CSV, detects invalid rows, and flags duplicates', () => {
    const csv = [
      'Date,Description,Category,Type,Amount',
      '2026-12-01,Monthly Salary,Salary,income,3500',
      '2026-12-02,Groceries Store,Groceries,expense,85.50',
      '2026-12-02,Groceries Store,Groceries,expense,85.50',
      'bad-date,Missing Amount,Other,expense,abc',
    ].join('\n');

    const parsed = parseCSVString(csv, 'fin.csv');
    const mapping = autoDetectFinanceMapping(parsed.headers);
    expect(mapping.date).toBe('Date');
    expect(mapping.amount).toBe('Amount');

    const results = validateFinanceCSVRows(parsed.rows, mapping, [], parsed.fileName);
    expect(results).toHaveLength(4);
    expect(results[0].status).toBe('valid');
    expect(results[1].status).toBe('valid');
    expect(results[2].status).toBe('duplicate');
    expect(results[3].status).toBe('invalid');
    expect(results[3].errors.length).toBeGreaterThan(0);
  });

  it('detects duplicates against already-stored transactions', () => {
    const existing: Transaction[] = [
      {
        id: 'tx_existing',
        date: '2026-12-01',
        description: 'Monthly Salary',
        category: 'Salary',
        type: 'income',
        amount: 3500,
        source: 'manual',
        createdAt: '2026-12-01T00:00:00Z',
      },
    ];
    const csv = 'Date,Description,Category,Type,Amount\n2026-12-01,Monthly Salary,Salary,income,3500';
    const parsed = parseCSVString(csv, 'dup.csv');
    const mapping = autoDetectFinanceMapping(parsed.headers);
    const results = validateFinanceCSVRows(parsed.rows, mapping, existing, parsed.fileName);
    expect(results[0].status).toBe('duplicate');
  });

  it('parses and validates health CSV rows including out-of-range checks', () => {
    const csv = [
      'Date,Weight (kg),Calories,Protein (g),Workout Type,Workout Duration (min),Sleep (hours),Water (litres)',
      '2026-12-10,73.1,2200,145,Strength,50,7.6,2.9',
      '2026-12-11,999,2200,145,Strength,50,7.6,2.9',
    ].join('\n');

    const parsed = parseCSVString(csv, 'health.csv');
    const mapping = autoDetectHealthMapping(parsed.headers);
    const results = validateHealthCSVRows(parsed.rows, mapping, [], parsed.fileName);
    expect(results[0].status).toBe('valid');
    expect(results[0].parsed?.proteinG).toBe(145);
    expect(results[1].status).toBe('invalid');
    expect(results[1].errors[0]).toContain('Weight (kg)');
  });

  it('parses and auto-maps GPay/UPI CSVs with BOM, Sent/Received/Self transfer, and auto-categorization', () => {
    const gpayCsv = [
      '\uFEFFDate,Time,Type,Counterparty,Amount_INR,UPI_Transaction_ID,Bank_or_account,PDF_Page',
      '2026-06-05,20:21,Sent,AJAY KIRANA STORE,20.0,615637013382,State Bank of India 1637,1',
      '2026-06-08,19:32,Sent,NAVIN CAFE,20.0,615953683914,State Bank of India 1637,2',
      '2026-08-02,20:04,Received,G Gaurav Rao,2000.0,621419100718,HDFC Bank 2701,15',
      '2026-08-02,20:13,Self transfer,State Bank of India 1637,2800.0,658081083194,HDFC Bank 2701,15',
      '2026-11-02,14:07,Sent,CHHATTISGARH SWAMI VIVEKANAND TECHNICAL UNIVERSITY,587.0,630687597413,State Bank of India 1637,34',
      '2026-11-02,14:58,Sent,CHHATTISGARH SWAMI VIVEKANAND TECHNICAL UNIVERSITY,587.0,630661695910,State Bank of India 1637,34',
    ].join('\n');

    const parsed = parseCSVString(gpayCsv, 'gpay_transactions_jun_nov_2026.csv');
    const mapping = autoDetectFinanceMapping(parsed.headers);
    expect(mapping.date).toBe('Date');
    expect(mapping.description).toBe('Counterparty');
    expect(mapping.type).toBe('Type');
    expect(mapping.amount).toBe('Amount_INR');

    const results = validateFinanceCSVRows(parsed.rows, mapping, [], parsed.fileName);
    expect(results[0].status).toBe('valid');
    expect(results[0].parsed?.type).toBe('expense');
    expect(results[0].parsed?.category).toBe('Groceries');

    expect(results[1].status).toBe('valid');
    expect(results[1].parsed?.category).toBe('Food & Dining');

    expect(results[2].status).toBe('valid');
    expect(results[2].parsed?.type).toBe('income');

    expect(results[3].status).toBe('skipped');

    // Different UPI Transaction IDs on same day should both be valid (not false duplicates)
    expect(results[4].status).toBe('valid');
    expect(results[5].status).toBe('valid');
    expect(results[4].parsed?.category).toBe('Education');
  });

  it('normalizes multiple date formats and sanitizes unsafe strings', () => {
    expect(normalizeDateString('2026-12-19')).toBe('2026-12-19');
    expect(normalizeDateString('19/12/2026')).toBe('2026-12-19');
    expect(normalizeDateString('not-a-date')).toBeNull();
    expect(sanitizeText('<script>alert(1)</script>Coffee')).toBe('scriptalert(1)/scriptCoffee');
  });
});

describe('Storage CRUD & Empty States & AI Evidence Grounding', () => {
  it('persists CRUD updates and clear/reset via LocalStorageAdapter', () => {
    const memoryStore = new Map<string, string>();
    const fakeWindow = {
      localStorage: {
        getItem: (k: string) => memoryStore.get(k) ?? null,
        setItem: (k: string, v: string) => memoryStore.set(k, v),
      },
    };
    // @ts-expect-error test mock for window.localStorage in node environment
    globalThis.window = fakeWindow;

    const adapter = new LocalStorageAdapter('test_key');
    const initial = adapter.load();
    expect(initial.transactions.length).toBeGreaterThan(10);
    expect(initial.settings.isDemoData).toBe(true);

    const cleared = adapter.clear();
    expect(cleared.transactions).toHaveLength(0);
    expect(cleared.healthRecords).toHaveLength(0);
    expect(cleared.settings.isDemoData).toBe(false);

    const reloaded = adapter.load();
    expect(reloaded.transactions).toHaveLength(0);

    const reset = adapter.resetToDemo();
    expect(reset.settings.isDemoData).toBe(true);
    expect(reset.transactions.length).toBeGreaterThan(10);
  });

  it('communicates insufficient data honestly on empty datasets without fabricating insights', () => {
    const empty = createEmptyDataset();
    const insights = generateDeterministicInsights(empty, { period: 'all' }, '2026-12-19');
    expect(insights.length).toBeGreaterThanOrEqual(2);
    expect(insights.every((i) => i.confidence === 'low')).toBe(true);
    expect(insights.every((i) => i.evidenceIds.length === 0)).toBe(true);
    expect(insights[0].title.toLowerCase()).toContain('insufficient');
  });

  it('grounds every deterministic AI insight against actual record IDs in the demo dataset', () => {
    const demo = createDemoDataset();
    const filter = { period: 'ytd' as const };
    const ctx = buildAIContextSummary(demo, filter, '2026-12-19');
    const validIds = new Set([
      ...demo.transactions.map((t) => t.id),
      ...demo.healthRecords.map((h) => h.id),
    ]);

    const insights = generateDeterministicInsights(demo, filter, '2026-12-19');
    expect(insights).toHaveLength(4);
    for (const ins of insights) {
      expect(ins.observation.length).toBeGreaterThan(20);
      expect(ins.supportingData.length).toBeGreaterThan(0);
      for (const id of ins.evidenceIds) {
        expect(validIds.has(id)).toBe(true);
      }
    }
    expect(ctx.finance.totalIncome).toBeGreaterThan(0);
    expect(filterRecordsByDate(demo.transactions, { period: '30d' }, '2026-12-19').length).toBeGreaterThan(0);
  });
});
