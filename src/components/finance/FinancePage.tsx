import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Download,
  Pencil,
  Plus,
  Search,
  Target,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import { CSVImportModal, downloadCSVTemplate } from '@/components/csv/CSVImportModal';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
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
  formatCompactCurrency,
  formatCurrency,
  formatDisplayDate,
  generateId,
  sanitizeText,
} from '@/lib/utils';
import type {
  AppDataset,
  Budget,
  FinancialGoal,
  Transaction,
  TransactionType,
} from '@/types/domain';
import {
  computeBudgetStatuses,
  computeCategoryBreakdown,
  computeFinanceSummary,
  computeMonthlyFinanceSeries,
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
}

export function FinancePage({
  dataset,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onImportTransactions,
  onSaveBudget,
  onDeleteBudget,
  onSaveGoal,
  onDeleteGoal,
}: FinancePageProps) {
  const { transactions, budgets, goals, settings } = dataset;

  // Filters
  const [search, setSearch] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('all');
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');

  // Modals
  const [txModalOpen, setTxModalOpen] = React.useState(false);
  const [editingTx, setEditingTx] = React.useState<Transaction | null>(null);
  const [csvOpen, setCsvOpen] = React.useState(false);
  const [budgetModalOpen, setBudgetModalOpen] = React.useState(false);
  const [goalModalOpen, setGoalModalOpen] = React.useState(false);
  const [editingGoal, setEditingGoal] = React.useState<FinancialGoal | null>(null);

  const allCategories = React.useMemo(() => {
    const set = new Set<string>([
      ...FINANCE_EXPENSE_CATEGORIES,
      ...FINANCE_INCOME_CATEGORIES,
      ...transactions.map((t) => t.category),
    ]);
    return Array.from(set).sort();
  }, [transactions]);

  const filteredTransactions = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...transactions]
      .filter((t) => {
        if (typeFilter !== 'all' && t.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        if (dateFrom && t.date < dateFrom) return false;
        if (dateTo && t.date > dateTo) return false;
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
  }, [transactions, search, typeFilter, categoryFilter, dateFrom, dateTo]);

  const summary = React.useMemo(
    () => computeFinanceSummary(filteredTransactions),
    [filteredTransactions]
  );
  const monthlySeries = React.useMemo(
    () => computeMonthlyFinanceSeries(filteredTransactions),
    [filteredTransactions]
  );
  const categoryBreakdown = React.useMemo(
    () => computeCategoryBreakdown(filteredTransactions),
    [filteredTransactions]
  );
  const budgetStatuses = React.useMemo(
    () => computeBudgetStatuses(transactions, budgets),
    [transactions, budgets]
  );

  const openNewTx = () => {
    setEditingTx(null);
    setTxModalOpen(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setTxModalOpen(true);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-[#252A25]">
            Finance
          </h1>
          <p className="mt-1 text-[14px] text-[#747A73]">
            Manage transactions, monthly category budgets, savings rate, and financial goals.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => downloadCSVTemplate('finance')}>
            <Download className="h-3.5 w-3.5" />
            Template
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setCsvOpen(true)}>
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </Button>
          <Button size="sm" onClick={openNewTx}>
            <Plus className="h-4 w-4" />
            Add Transaction
          </Button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Filtered Income"
          value={formatCurrency(summary.totalIncome, settings.currency)}
        />
        <MetricTile
          label="Filtered Expenses"
          value={formatCurrency(summary.totalExpenses, settings.currency)}
        />
        <MetricTile
          label="Net Savings"
          value={formatCurrency(summary.netSavings, settings.currency)}
        />
        <MetricTile label="Savings Rate" value={`${summary.savingsRate}%`} />
      </div>

      {/* Analytics Row */}
      {filteredTransactions.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Monthly Cashflow</CardTitle>
              <CardDescription>Income vs expenses across filtered records</CardDescription>
            </CardHeader>
            <CardContent className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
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
                    contentStyle={{ borderRadius: 8, borderColor: '#E8EBE5', fontSize: 12 }}
                  />
                  <Bar dataKey="income" name="Income" fill="#789575" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#C9D2BD" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Expense Categories</CardTitle>
              <CardDescription>Distribution by category</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {categoryBreakdown.length === 0 ? (
                <p className="py-12 text-center text-[13px] text-[#747A73]">
                  No expense entries match current filters.
                </p>
              ) : (
                categoryBreakdown.slice(0, 6).map((c) => (
                  <div key={c.category} className="space-y-1">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[#252A25]">{c.category}</span>
                      <span className="text-[#747A73]">
                        {formatCurrency(c.amount, settings.currency)} ({c.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F8F9F6] border border-[#E8EBE5]">
                      <div
                        className="h-full rounded-full bg-[#789575]"
                        style={{ width: `${Math.min(100, c.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Budgets & Financial Goals */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Monthly Budgets */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Monthly Budgets</CardTitle>
              <CardDescription>
                {budgetStatuses[0]?.monthKey
                  ? `Tracking against ${budgetStatuses[0].monthKey} spending`
                  : 'Set monthly category spending caps'}
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => setBudgetModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add Budget
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {budgetStatuses.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-[#747A73]">
                No budgets configured yet. Add a monthly category cap to track pacing.
              </p>
            ) : (
              budgetStatuses.map(({ budget, spent, utilizationPct }) => {
                const over = spent > budget.monthlyLimit;
                return (
                  <div
                    key={budget.id}
                    className="rounded-[12px] border border-[#E8EBE5] bg-[#F8F9F6] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[13px] font-medium text-[#252A25]">
                          {budget.category}
                        </span>
                        <span className="ml-2 text-[12px] text-[#747A73]">
                          {formatCurrency(spent, settings.currency)} /{' '}
                          {formatCurrency(budget.monthlyLimit, settings.currency)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={over ? 'outline' : 'pale'}>
                          {utilizationPct}%{over ? ' over' : ''}
                        </Badge>
                        <button
                          type="button"
                          onClick={() => onDeleteBudget(budget.id)}
                          aria-label={`Delete ${budget.category} budget`}
                          className="text-[#747A73] hover:text-[#252A25] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white border border-[#E8EBE5]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, utilizationPct)}%`,
                          backgroundColor: over ? '#747A73' : '#789575',
                        }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Financial Goals */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Financial Goals</CardTitle>
              <CardDescription>Track progress toward savings milestones</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingGoal(null);
                setGoalModalOpen(true);
              }}
            >
              <Target className="h-3.5 w-3.5" />
              Add Goal
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {goals.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-[#747A73]">
                No savings goals added yet.
              </p>
            ) : (
              goals.map((goal) => {
                const pct =
                  goal.targetAmount > 0
                    ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                    : 0;
                return (
                  <div
                    key={goal.id}
                    className="rounded-[12px] border border-[#E8EBE5] bg-[#F8F9F6] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[13px] font-medium text-[#252A25]">{goal.name}</p>
                        <p className="text-[12px] text-[#747A73]">
                          {formatCurrency(goal.currentAmount, settings.currency)} of{' '}
                          {formatCurrency(goal.targetAmount, settings.currency)} • Target{' '}
                          {formatDisplayDate(goal.targetDate)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="pale">{pct}%</Badge>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGoal(goal);
                            setGoalModalOpen(true);
                          }}
                          aria-label={`Edit goal ${goal.name}`}
                          className="p-1 text-[#747A73] hover:text-[#252A25] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteGoal(goal.id)}
                          aria-label={`Delete goal ${goal.name}`}
                          className="p-1 text-[#747A73] hover:text-[#252A25] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white border border-[#E8EBE5]">
                      <div
                        className="h-full rounded-full bg-[#789575]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Transaction History & Filters */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Transaction History</CardTitle>
              <CardDescription>
                Showing {filteredTransactions.length} of {transactions.length} record(s)
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#747A73]" />
                <Input
                  placeholder="Search descriptions..."
                  aria-label="Search transaction descriptions"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-[200px] pl-8 text-[13px]"
                />
              </div>

              <Select
                aria-label="Filter by transaction type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
                className="w-[130px] text-[13px]"
              >
                <option value="all">All types</option>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </Select>

              <Select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-[160px] text-[13px]"
              >
                <option value="all">All categories</option>
                {allCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>

              <Input
                type="date"
                aria-label="Filter from date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-[138px] text-[13px]"
              />
              <Input
                type="date"
                aria-label="Filter to date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-[138px] text-[13px]"
              />
              {(search || typeFilter !== 'all' || categoryFilter !== 'all' || dateFrom || dateTo) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setTypeFilter('all');
                    setCategoryFilter('all');
                    setDateFrom('');
                    setDateTo('');
                  }}
                >
                  Reset
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {filteredTransactions.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title="No transactions match your filters"
              description="Add a transaction manually, import a CSV file, or clear active search filters."
              action={<Button onClick={openNewTx}>Add Transaction</Button>}
            />
          ) : (
            <div className="overflow-x-auto rounded-[12px] border border-[#E8EBE5]">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-[#F8F9F6] text-[12px] text-[#747A73] border-b border-[#E8EBE5]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Description</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium text-right">Amount</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EBE5] bg-white">
                  {filteredTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#F8F9F6]/60">
                      <td className="whitespace-nowrap px-4 py-3 text-[#747A73]">
                        {formatDisplayDate(tx.date)}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#252A25]">
                        <span>{tx.description}</span>
                        {tx.source === 'csv' && (
                          <span className="ml-2 text-[11px] font-normal text-[#747A73]">
                            (CSV)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral">{tx.category}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={tx.type === 'income' ? 'pale' : 'outline'}>
                          {tx.type === 'income' ? 'Income' : 'Expense'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-[#252A25]">
                        {tx.type === 'income' ? '+' : '-'}
                        {formatCurrency(tx.amount, settings.currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditTx(tx)}
                            aria-label={`Edit ${tx.description}`}
                            className="rounded-[6px] p-1.5 text-[#747A73] hover:bg-[#E5E8CE]/60 hover:text-[#252A25] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx.id)}
                            aria-label={`Delete ${tx.description}`}
                            className="rounded-[6px] p-1.5 text-[#747A73] hover:bg-[#F8F9F6] hover:text-[#252A25] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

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

      {/* Budget Modal */}
      <BudgetFormModal
        open={budgetModalOpen}
        onClose={() => setBudgetModalOpen(false)}
        onSave={(b) => {
          onSaveBudget(b);
          setBudgetModalOpen(false);
        }}
      />

      {/* Goal Modal */}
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

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4">
      <p className="text-[12px] font-medium text-[#747A73]">{label}</p>
      <p className="mt-1.5 text-[22px] font-semibold tracking-tight text-[#252A25]">
        {value}
      </p>
    </Card>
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

        {error && <p className="text-[12px] text-[#252A25] font-medium">{error}</p>}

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

function BudgetFormModal({
  open,
  onClose,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (budget: Budget) => void;
}) {
  const [category, setCategory] = React.useState<string>('Food & Dining');
  const [limit, setLimit] = React.useState('200');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(limit);
    if (Number.isNaN(num) || num <= 0) return;
    onSave({
      id: generateId('b'),
      category,
      monthlyLimit: Number(num.toFixed(2)),
    });
  };

  return (
    <Modal open={open} onClose={onClose} title="Set Monthly Category Budget">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="b-cat">Expense Category</Label>
          <Select
            id="b-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {FINANCE_EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="b-limit">Monthly Limit</Label>
          <Input
            id="b-limit"
            type="number"
            step="1"
            min="1"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            required
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save Budget</Button>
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
            placeholder="e.g. Emergency Fund"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="g-cur">Saved So Far</Label>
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
