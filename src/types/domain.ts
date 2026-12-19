export type TransactionType = 'income' | 'expense';

export type DataSource = 'manual' | 'csv' | 'demo';

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  category: string;
  type: TransactionType;
  amount: number;
  source: DataSource;
  sourceRef?: string;
  createdAt: string;
}

export interface Budget {
  id: string;
  category: string;
  monthlyLimit: number;
}

export interface FinancialGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
}

export interface HealthRecord {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number | null;
  calories: number | null;
  proteinG: number | null;
  workoutType: string;
  workoutDurationMin: number | null;
  sleepHours: number | null;
  waterLitres: number | null;
  notes?: string;
  source: DataSource;
  sourceRef?: string;
  createdAt: string;
}

export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP';

export interface UserSettings {
  displayName: string;
  currency: CurrencyCode;
  dailyCalorieTarget: number;
  dailyProteinTarget: number;
  weeklyWorkoutTarget: number;
  dailySleepTarget: number;
  dailyWaterTarget: number;
  isDemoData: boolean;
}

export type ReportingPeriod = '30d' | '90d' | 'ytd' | 'all' | 'custom';

export interface DateRangeFilter {
  period: ReportingPeriod;
  startDate?: string;
  endDate?: string;
}

export type InsightDomain = 'finance' | 'health' | 'cross-domain';

export interface EvidenceRef {
  id: string;
  kind: 'transaction' | 'health';
  date: string;
  label: string;
  value: string;
}

export interface AIInsight {
  id: string;
  domain: InsightDomain;
  title: string;
  observation: string;
  supportingData: string[];
  dateRange: string;
  reasoning: string;
  confidence: 'high' | 'medium' | 'low';
  limitations: string;
  evidenceIds: string[];
  evidenceRefs?: EvidenceRef[];
  sourceMode?: 'gemini' | 'openai' | 'local-analytical';
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  structuredInsight?: AIInsight;
  challengedInsightId?: string;
}

export interface AppDataset {
  transactions: Transaction[];
  budgets: Budget[];
  goals: FinancialGoal[];
  healthRecords: HealthRecord[];
  settings: UserSettings;
}

export type NavigationTab =
  | 'overview'
  | 'finance'
  | 'health'
  | 'insights'
  | 'year-in-review'
  | 'settings';
