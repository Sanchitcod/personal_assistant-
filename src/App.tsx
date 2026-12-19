import React, { Suspense, lazy } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { OverviewPage } from '@/components/overview/OverviewPage';
import { fetchBackendStatus } from '@/services/aiClient';
import { defaultStorage } from '@/services/storage';
import type {
  AIInsight,
  AppDataset,
  Budget,
  DateRangeFilter,
  FinancialGoal,
  HealthRecord,
  NavigationTab,
  Transaction,
  UserSettings,
} from '@/types/domain';

const FinancePage = lazy(() =>
  import('@/components/finance/FinancePage').then((m) => ({ default: m.FinancePage }))
);
const HealthPage = lazy(() =>
  import('@/components/health/HealthPage').then((m) => ({ default: m.HealthPage }))
);
const AIInsightsPage = lazy(() =>
  import('@/components/insights/AIInsightsPage').then((m) => ({ default: m.AIInsightsPage }))
);
const YearInReviewPage = lazy(() =>
  import('@/components/review/YearInReviewPage').then((m) => ({ default: m.YearInReviewPage }))
);
const SettingsPage = lazy(() =>
  import('@/components/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-[16px] border border-[#303830] bg-[#1C221D] p-8 text-center"
    >
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#303830] border-t-[#789575]" />
      <p className="text-[13px] font-medium text-[#9EA79D]">Loading view…</p>
    </div>
  );
}

export function App() {
  const [dataset, setDataset] = React.useState<AppDataset>(() => defaultStorage.load());
  const [activeTab, setActiveTab] = React.useState<NavigationTab>('overview');
  const [periodFilter, setPeriodFilter] = React.useState<DateRangeFilter>({
    period: 'ytd',
  });
  const [aiMode, setAiMode] = React.useState<string>('local-analytical');
  const [focusedInsight, setFocusedInsight] = React.useState<AIInsight | null>(null);
  const [healthTheme, setHealthTheme] = React.useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined' || !window.localStorage) return 'light';
    const saved = window.localStorage.getItem('morrow_health_theme_v1');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const handleToggleHealthTheme = React.useCallback(() => {
    setHealthTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          window.localStorage.setItem('morrow_health_theme_v1', next);
        } catch {
          // ignore
        }
      }
      return next;
    });
  }, []);

  React.useEffect(() => {
    fetchBackendStatus().then((status) => {
      setAiMode(status.aiMode);
    });
  }, []);

  const persistDataset = React.useCallback((updater: (prev: AppDataset) => AppDataset) => {
    setDataset((prev) => {
      const next = updater(prev);
      const hasDemoRecords =
        next.transactions.some((t) => t.source === 'demo') ||
        next.healthRecords.some((h) => h.source === 'demo');
      const normalized: AppDataset = {
        ...next,
        settings: {
          ...next.settings,
          isDemoData: hasDemoRecords,
        },
      };
      defaultStorage.save(normalized);
      return normalized;
    });
  }, []);

  // Finance CRUD
  const handleAddTransaction = (tx: Transaction) =>
    persistDataset((prev) => ({
      ...prev,
      transactions: [tx, ...prev.transactions],
    }));

  const handleUpdateTransaction = (tx: Transaction) =>
    persistDataset((prev) => ({
      ...prev,
      transactions: prev.transactions.map((item) => (item.id === tx.id ? tx : item)),
    }));

  const handleDeleteTransaction = (id: string) =>
    persistDataset((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((item) => item.id !== id),
    }));

  const handleImportTransactions = (txs: Transaction[]) =>
    persistDataset((prev) => ({
      ...prev,
      transactions: [...txs, ...prev.transactions],
    }));

  const handleSaveBudget = (budget: Budget) =>
    persistDataset((prev) => {
      const exists = prev.budgets.some((b) => b.category === budget.category);
      return {
        ...prev,
        budgets: exists
          ? prev.budgets.map((b) =>
              b.category === budget.category
                ? { ...b, monthlyLimit: budget.monthlyLimit }
                : b
            )
          : [...prev.budgets, budget],
      };
    });

  const handleDeleteBudget = (id: string) =>
    persistDataset((prev) => ({
      ...prev,
      budgets: prev.budgets.filter((b) => b.id !== id),
    }));

  const handleSaveGoal = (goal: FinancialGoal) =>
    persistDataset((prev) => {
      const exists = prev.goals.some((g) => g.id === goal.id);
      return {
        ...prev,
        goals: exists
          ? prev.goals.map((g) => (g.id === goal.id ? goal : g))
          : [...prev.goals, goal],
      };
    });

  const handleDeleteGoal = (id: string) =>
    persistDataset((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));

  // Health CRUD
  const handleAddHealth = (record: HealthRecord) =>
    persistDataset((prev) => ({
      ...prev,
      healthRecords: [record, ...prev.healthRecords],
    }));

  const handleUpdateHealth = (record: HealthRecord) =>
    persistDataset((prev) => ({
      ...prev,
      healthRecords: prev.healthRecords.map((item) =>
        item.id === record.id ? record : item
      ),
    }));

  const handleDeleteHealth = (id: string) =>
    persistDataset((prev) => ({
      ...prev,
      healthRecords: prev.healthRecords.filter((item) => item.id !== id),
    }));

  const handleImportHealth = (records: HealthRecord[]) =>
    persistDataset((prev) => ({
      ...prev,
      healthRecords: [...records, ...prev.healthRecords],
    }));

  // Settings & Workspace
  const handleUpdateSettings = (nextSettings: UserSettings) =>
    persistDataset((prev) => ({
      ...prev,
      settings: nextSettings,
    }));

  const handleClearDemoData = () => {
    const cleared = defaultStorage.clear();
    setDataset(cleared);
  };

  const handleResetDemoData = () => {
    const demo = defaultStorage.resetToDemo();
    setDataset(demo);
  };

  const handleAskAboutInsight = (insight: AIInsight) => {
    setFocusedInsight(insight);
    setActiveTab('insights');
  };

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      isDemoData={dataset.settings.isDemoData}
      onClearDemoData={handleClearDemoData}
      aiMode={aiMode}
      displayName={dataset.settings.displayName}
      contentTheme={activeTab === 'health' && healthTheme === 'light' ? 'light' : 'dark'}
    >
      {activeTab === 'overview' && (
        <OverviewPage
          dataset={dataset}
          periodFilter={periodFilter}
          onPeriodChange={setPeriodFilter}
          onNavigate={setActiveTab}
          onAskAboutInsight={handleAskAboutInsight}
        />
      )}

      <Suspense fallback={<RouteFallback />}>
        {activeTab === 'finance' && (
          <FinancePage
            dataset={dataset}
            onAddTransaction={handleAddTransaction}
            onUpdateTransaction={handleUpdateTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onImportTransactions={handleImportTransactions}
            onSaveBudget={handleSaveBudget}
            onDeleteBudget={handleDeleteBudget}
            onSaveGoal={handleSaveGoal}
            onDeleteGoal={handleDeleteGoal}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'health' && (
          <HealthPage
            dataset={dataset}
            onAddRecord={handleAddHealth}
            onUpdateRecord={handleUpdateHealth}
            onDeleteRecord={handleDeleteHealth}
            onImportRecords={handleImportHealth}
            healthTheme={healthTheme}
            onToggleTheme={handleToggleHealthTheme}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'insights' && (
          <AIInsightsPage
            dataset={dataset}
            periodFilter={periodFilter}
            onPeriodChange={setPeriodFilter}
            aiMode={aiMode}
            initialFocusedInsight={focusedInsight}
            onClearFocusedInsight={() => setFocusedInsight(null)}
          />
        )}

        {activeTab === 'year-in-review' && <YearInReviewPage dataset={dataset} />}

        {activeTab === 'settings' && (
          <SettingsPage
            dataset={dataset}
            aiMode={aiMode}
            onUpdateSettings={handleUpdateSettings}
            onResetDemoData={handleResetDemoData}
            onClearAllData={handleClearDemoData}
          />
        )}
      </Suspense>
    </AppShell>
  );
}

export default App;
