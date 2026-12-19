import type {
  AppDataset,
  Budget,
  FinancialGoal,
  HealthRecord,
  Transaction,
  UserSettings,
} from '@/types/domain';

export const FINANCE_EXPENSE_CATEGORIES = [
  'Housing',
  'Groceries',
  'Food & Dining',
  'Transport',
  'Fitness & Health',
  'Subscriptions',
  'Education',
  'Entertainment',
  'Utilities',
  'Other',
] as const;

export const FINANCE_INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Investments',
  'Scholarship / Stipend',
  'Other',
] as const;

export const WORKOUT_TYPES = [
  'Strength',
  'Running',
  'Cycling',
  'Yoga',
  'HIIT',
  'Walking',
  'Rest',
] as const;

export const DEFAULT_SETTINGS: UserSettings = {
  displayName: 'Aarav',
  currency: 'USD',
  dailyCalorieTarget: 2250,
  dailyProteinTarget: 135,
  weeklyWorkoutTarget: 4,
  dailySleepTarget: 7.5,
  dailyWaterTarget: 2.8,
  isDemoData: true,
};

export const EMPTY_SETTINGS: UserSettings = {
  ...DEFAULT_SETTINGS,
  displayName: 'There',
  isDemoData: false,
};

const DEMO_TRANSACTIONS: Transaction[] = [
  // July 2026
  { id: 'tx_demo_01', date: '2026-07-01', description: 'Monthly Tech Stipend / Salary', category: 'Salary', type: 'income', amount: 3400, source: 'demo', createdAt: '2026-07-01T09:00:00Z' },
  { id: 'tx_demo_02', date: '2026-07-02', description: 'Apartment Rent', category: 'Housing', type: 'expense', amount: 1150, source: 'demo', createdAt: '2026-07-02T09:00:00Z' },
  { id: 'tx_demo_03', date: '2026-07-06', description: 'Fresh Market Groceries', category: 'Groceries', type: 'expense', amount: 165, source: 'demo', createdAt: '2026-07-06T18:00:00Z' },
  { id: 'tx_demo_04', date: '2026-07-10', description: 'Metro Transit Pass', category: 'Transport', type: 'expense', amount: 78, source: 'demo', createdAt: '2026-07-10T12:00:00Z' },
  { id: 'tx_demo_05', date: '2026-07-14', description: 'Takeout & Coffee Runs', category: 'Food & Dining', type: 'expense', amount: 195, source: 'demo', createdAt: '2026-07-14T20:00:00Z' },
  { id: 'tx_demo_06', date: '2026-07-18', description: 'Gym Membership', category: 'Fitness & Health', type: 'expense', amount: 55, source: 'demo', createdAt: '2026-07-18T10:00:00Z' },
  { id: 'tx_demo_07', date: '2026-07-22', description: 'Electricity & Fiber Internet', category: 'Utilities', type: 'expense', amount: 118, source: 'demo', createdAt: '2026-07-22T14:00:00Z' },
  { id: 'tx_demo_08', date: '2026-07-27', description: 'UI Design Freelance Sprint', category: 'Freelance', type: 'income', amount: 450, source: 'demo', createdAt: '2026-07-27T17:00:00Z' },

  // August 2026
  { id: 'tx_demo_09', date: '2026-08-01', description: 'Monthly Tech Stipend / Salary', category: 'Salary', type: 'income', amount: 3400, source: 'demo', createdAt: '2026-08-01T09:00:00Z' },
  { id: 'tx_demo_10', date: '2026-08-02', description: 'Apartment Rent', category: 'Housing', type: 'expense', amount: 1150, source: 'demo', createdAt: '2026-08-02T09:00:00Z' },
  { id: 'tx_demo_11', date: '2026-08-05', description: 'Whole Foods & Produce', category: 'Groceries', type: 'expense', amount: 190, source: 'demo', createdAt: '2026-08-05T18:00:00Z' },
  { id: 'tx_demo_12', date: '2026-08-11', description: 'Late-Night Delivery Orders', category: 'Food & Dining', type: 'expense', amount: 245, source: 'demo', createdAt: '2026-08-11T21:00:00Z' },
  { id: 'tx_demo_13', date: '2026-08-15', description: 'Metro Transit Pass', category: 'Transport', type: 'expense', amount: 78, source: 'demo', createdAt: '2026-08-15T12:00:00Z' },
  { id: 'tx_demo_14', date: '2026-08-18', description: 'Gym Membership & Whey Protein', category: 'Fitness & Health', type: 'expense', amount: 110, source: 'demo', createdAt: '2026-08-18T10:00:00Z' },
  { id: 'tx_demo_15', date: '2026-08-24', description: 'Cloud & Productivity Subscriptions', category: 'Subscriptions', type: 'expense', amount: 46, source: 'demo', createdAt: '2026-08-24T11:00:00Z' },
  { id: 'tx_demo_16', date: '2026-08-28', description: 'Utilities & Water', category: 'Utilities', type: 'expense', amount: 124, source: 'demo', createdAt: '2026-08-28T14:00:00Z' },

  // September 2026
  { id: 'tx_demo_17', date: '2026-09-01', description: 'Monthly Tech Stipend / Salary', category: 'Salary', type: 'income', amount: 3600, source: 'demo', createdAt: '2026-09-01T09:00:00Z' },
  { id: 'tx_demo_18', date: '2026-09-02', description: 'Apartment Rent', category: 'Housing', type: 'expense', amount: 1150, source: 'demo', createdAt: '2026-09-02T09:00:00Z' },
  { id: 'tx_demo_19', date: '2026-09-06', description: 'Weekly Meal Prep Groceries', category: 'Groceries', type: 'expense', amount: 230, source: 'demo', createdAt: '2026-09-06T18:00:00Z' },
  { id: 'tx_demo_20', date: '2026-09-12', description: 'Dining Out with Friends', category: 'Food & Dining', type: 'expense', amount: 145, source: 'demo', createdAt: '2026-09-12T20:00:00Z' },
  { id: 'tx_demo_21', date: '2026-09-15', description: 'Online ML Course Certificate', category: 'Education', type: 'expense', amount: 149, source: 'demo', createdAt: '2026-09-15T16:00:00Z' },
  { id: 'tx_demo_22', date: '2026-09-18', description: 'Gym Membership', category: 'Fitness & Health', type: 'expense', amount: 55, source: 'demo', createdAt: '2026-09-18T10:00:00Z' },
  { id: 'tx_demo_23', date: '2026-09-21', description: 'Transit & Ride Share', category: 'Transport', type: 'expense', amount: 92, source: 'demo', createdAt: '2026-09-21T12:00:00Z' },
  { id: 'tx_demo_24', date: '2026-09-26', description: 'Weekend Hackathon Consulting', category: 'Freelance', type: 'income', amount: 600, source: 'demo', createdAt: '2026-09-26T17:00:00Z' },
  { id: 'tx_demo_25', date: '2026-09-28', description: 'Utilities & Internet', category: 'Utilities', type: 'expense', amount: 112, source: 'demo', createdAt: '2026-09-28T14:00:00Z' },

  // October 2026
  { id: 'tx_demo_26', date: '2026-10-01', description: 'Monthly Tech Stipend / Salary', category: 'Salary', type: 'income', amount: 3600, source: 'demo', createdAt: '2026-10-01T09:00:00Z' },
  { id: 'tx_demo_27', date: '2026-10-02', description: 'Apartment Rent', category: 'Housing', type: 'expense', amount: 1150, source: 'demo', createdAt: '2026-10-02T09:00:00Z' },
  { id: 'tx_demo_28', date: '2026-10-07', description: 'Trader Joe’s Meal Prep Haul', category: 'Groceries', type: 'expense', amount: 240, source: 'demo', createdAt: '2026-10-07T18:00:00Z' },
  { id: 'tx_demo_29', date: '2026-10-12', description: 'Cafe & Lunch Takeout', category: 'Food & Dining', type: 'expense', amount: 168, source: 'demo', createdAt: '2026-10-12T13:00:00Z' },
  { id: 'tx_demo_30', date: '2026-10-16', description: 'Running Shoes Replacement', category: 'Fitness & Health', type: 'expense', amount: 135, source: 'demo', createdAt: '2026-10-16T15:00:00Z' },
  { id: 'tx_demo_31', date: '2026-10-18', description: 'Gym Membership', category: 'Fitness & Health', type: 'expense', amount: 55, source: 'demo', createdAt: '2026-10-18T10:00:00Z' },
  { id: 'tx_demo_32', date: '2026-10-20', description: 'Concert & Cinema Tickets', category: 'Entertainment', type: 'expense', amount: 95, source: 'demo', createdAt: '2026-10-20T21:00:00Z' },
  { id: 'tx_demo_33', date: '2026-10-24', description: 'Subscriptions Bundle', category: 'Subscriptions', type: 'expense', amount: 46, source: 'demo', createdAt: '2026-10-24T11:00:00Z' },
  { id: 'tx_demo_34', date: '2026-10-28', description: 'Utilities & Heating', category: 'Utilities', type: 'expense', amount: 128, source: 'demo', createdAt: '2026-10-28T14:00:00Z' },

  // November 2026
  { id: 'tx_demo_35', date: '2026-11-01', description: 'Monthly Tech Stipend / Salary', category: 'Salary', type: 'income', amount: 3600, source: 'demo', createdAt: '2026-11-01T09:00:00Z' },
  { id: 'tx_demo_36', date: '2026-11-02', description: 'Apartment Rent', category: 'Housing', type: 'expense', amount: 1150, source: 'demo', createdAt: '2026-11-02T09:00:00Z' },
  { id: 'tx_demo_37', date: '2026-11-05', description: 'High-Protein Groceries', category: 'Groceries', type: 'expense', amount: 255, source: 'demo', createdAt: '2026-11-05T18:00:00Z' },
  { id: 'tx_demo_38', date: '2026-11-10', description: 'Takeout & Bistro Dinners', category: 'Food & Dining', type: 'expense', amount: 210, source: 'demo', createdAt: '2026-11-10T20:00:00Z' },
  { id: 'tx_demo_39', date: '2026-11-14', description: 'Metro Transit + Train Ticket', category: 'Transport', type: 'expense', amount: 115, source: 'demo', createdAt: '2026-11-14T12:00:00Z' },
  { id: 'tx_demo_40', date: '2026-11-18', description: 'Gym & Creatine Supplement', category: 'Fitness & Health', type: 'expense', amount: 88, source: 'demo', createdAt: '2026-11-18T10:00:00Z' },
  { id: 'tx_demo_41', date: '2026-11-22', description: 'Tech Books & Workshops', category: 'Education', type: 'expense', amount: 74, source: 'demo', createdAt: '2026-11-22T16:00:00Z' },
  { id: 'tx_demo_42', date: '2026-11-25', description: 'Subscriptions Bundle', category: 'Subscriptions', type: 'expense', amount: 46, source: 'demo', createdAt: '2026-11-25T11:00:00Z' },
  { id: 'tx_demo_43', date: '2026-11-28', description: 'Utilities & Heating', category: 'Utilities', type: 'expense', amount: 136, source: 'demo', createdAt: '2026-11-28T14:00:00Z' },
  { id: 'tx_demo_44', date: '2026-11-29', description: 'Index Fund Dividend', category: 'Investments', type: 'income', amount: 140, source: 'demo', createdAt: '2026-11-29T10:00:00Z' },

  // December 2026 (up to Dec 18)
  { id: 'tx_demo_45', date: '2026-12-01', description: 'Monthly Tech Stipend / Salary', category: 'Salary', type: 'income', amount: 3800, source: 'demo', createdAt: '2026-12-01T09:00:00Z' },
  { id: 'tx_demo_46', date: '2026-12-02', description: 'Apartment Rent', category: 'Housing', type: 'expense', amount: 1150, source: 'demo', createdAt: '2026-12-02T09:00:00Z' },
  { id: 'tx_demo_47', date: '2026-12-05', description: 'Whole Foods Meal Prep', category: 'Groceries', type: 'expense', amount: 215, source: 'demo', createdAt: '2026-12-05T18:00:00Z' },
  { id: 'tx_demo_48', date: '2026-12-08', description: 'Holiday Coffee & Team Lunch', category: 'Food & Dining', type: 'expense', amount: 125, source: 'demo', createdAt: '2026-12-08T13:00:00Z' },
  { id: 'tx_demo_49', date: '2026-12-11', description: 'Metro Transit Pass', category: 'Transport', type: 'expense', amount: 78, source: 'demo', createdAt: '2026-12-11T12:00:00Z' },
  { id: 'tx_demo_50', date: '2026-12-13', description: 'Gym Membership', category: 'Fitness & Health', type: 'expense', amount: 55, source: 'demo', createdAt: '2026-12-13T10:00:00Z' },
  { id: 'tx_demo_51', date: '2026-12-15', description: 'Freelance Frontend Audit', category: 'Freelance', type: 'income', amount: 520, source: 'demo', createdAt: '2026-12-15T16:00:00Z' },
  { id: 'tx_demo_52', date: '2026-12-16', description: 'Winter Utilities & Fiber', category: 'Utilities', type: 'expense', amount: 142, source: 'demo', createdAt: '2026-12-16T14:00:00Z' },
  { id: 'tx_demo_53', date: '2026-12-18', description: 'Cloud & Productivity Subscriptions', category: 'Subscriptions', type: 'expense', amount: 46, source: 'demo', createdAt: '2026-12-18T11:00:00Z' },
];

const DEMO_BUDGETS: Budget[] = [
  { id: 'b_demo_1', category: 'Housing', monthlyLimit: 1200 },
  { id: 'b_demo_2', category: 'Groceries', monthlyLimit: 260 },
  { id: 'b_demo_3', category: 'Food & Dining', monthlyLimit: 180 },
  { id: 'b_demo_4', category: 'Transport', monthlyLimit: 110 },
  { id: 'b_demo_5', category: 'Fitness & Health', monthlyLimit: 100 },
  { id: 'b_demo_6', category: 'Utilities', monthlyLimit: 150 },
];

const DEMO_GOALS: FinancialGoal[] = [
  {
    id: 'g_demo_1',
    name: '6-Month Emergency Runway',
    targetAmount: 10000,
    currentAmount: 7850,
    targetDate: '2027-04-01',
  },
  {
    id: 'g_demo_2',
    name: 'Index Portfolio Milestone',
    targetAmount: 6000,
    currentAmount: 4200,
    targetDate: '2027-06-30',
  },
  {
    id: 'g_demo_3',
    name: 'Spring Cycling & Travel Fund',
    targetAmount: 1800,
    currentAmount: 1320,
    targetDate: '2027-03-15',
  },
];

const DEMO_HEALTH_RECORDS: HealthRecord[] = [
  // July 2026 (higher dining out, irregular workouts, lower sleep)
  { id: 'hr_demo_01', date: '2026-07-04', weightKg: 76.8, calories: 2520, proteinG: 104, workoutType: 'Running', workoutDurationMin: 30, sleepHours: 6.4, waterLitres: 2.1, source: 'demo', createdAt: '2026-07-04T21:00:00Z' },
  { id: 'hr_demo_02', date: '2026-07-11', weightKg: 76.6, calories: 2480, proteinG: 108, workoutType: 'Rest', workoutDurationMin: 0, sleepHours: 6.5, waterLitres: 2.0, source: 'demo', createdAt: '2026-07-11T21:00:00Z' },
  { id: 'hr_demo_03', date: '2026-07-18', weightKg: 76.5, calories: 2410, proteinG: 112, workoutType: 'Strength', workoutDurationMin: 45, sleepHours: 6.7, waterLitres: 2.2, source: 'demo', createdAt: '2026-07-18T21:00:00Z' },
  { id: 'hr_demo_04', date: '2026-07-25', weightKg: 76.4, calories: 2460, proteinG: 110, workoutType: 'Walking', workoutDurationMin: 40, sleepHours: 6.6, waterLitres: 2.3, source: 'demo', createdAt: '2026-07-25T21:00:00Z' },

  // August 2026 (late-night delivery spike, sleep dip)
  { id: 'hr_demo_05', date: '2026-08-03', weightKg: 76.5, calories: 2560, proteinG: 106, workoutType: 'Rest', workoutDurationMin: 0, sleepHours: 6.2, waterLitres: 2.0, source: 'demo', createdAt: '2026-08-03T21:00:00Z' },
  { id: 'hr_demo_06', date: '2026-08-10', weightKg: 76.7, calories: 2610, proteinG: 114, workoutType: 'Strength', workoutDurationMin: 45, sleepHours: 6.1, waterLitres: 2.2, source: 'demo', createdAt: '2026-08-10T21:00:00Z' },
  { id: 'hr_demo_07', date: '2026-08-17', weightKg: 76.3, calories: 2380, proteinG: 124, workoutType: 'Running', workoutDurationMin: 35, sleepHours: 6.6, waterLitres: 2.5, source: 'demo', createdAt: '2026-08-17T21:00:00Z' },
  { id: 'hr_demo_08', date: '2026-08-24', weightKg: 76.1, calories: 2340, proteinG: 126, workoutType: 'Strength', workoutDurationMin: 50, sleepHours: 6.8, waterLitres: 2.5, source: 'demo', createdAt: '2026-08-24T21:00:00Z' },

  // September 2026 (shifted toward meal prep groceries, steady workouts)
  { id: 'hr_demo_09', date: '2026-09-02', weightKg: 75.8, calories: 2280, proteinG: 132, workoutType: 'Strength', workoutDurationMin: 50, sleepHours: 7.1, waterLitres: 2.7, source: 'demo', createdAt: '2026-09-02T21:00:00Z' },
  { id: 'hr_demo_10', date: '2026-09-09', weightKg: 75.5, calories: 2240, proteinG: 136, workoutType: 'Running', workoutDurationMin: 40, sleepHours: 7.2, waterLitres: 2.8, source: 'demo', createdAt: '2026-09-09T21:00:00Z' },
  { id: 'hr_demo_11', date: '2026-09-16', weightKg: 75.3, calories: 2220, proteinG: 138, workoutType: 'Strength', workoutDurationMin: 55, sleepHours: 7.3, waterLitres: 2.8, source: 'demo', createdAt: '2026-09-16T21:00:00Z' },
  { id: 'hr_demo_12', date: '2026-09-23', weightKg: 75.1, calories: 2260, proteinG: 134, workoutType: 'Cycling', workoutDurationMin: 45, sleepHours: 7.2, waterLitres: 2.7, source: 'demo', createdAt: '2026-09-23T21:00:00Z' },

  // October 2026 (high consistency month)
  { id: 'hr_demo_13', date: '2026-10-03', weightKg: 74.9, calories: 2210, proteinG: 140, workoutType: 'Strength', workoutDurationMin: 55, sleepHours: 7.5, waterLitres: 2.9, source: 'demo', createdAt: '2026-10-03T21:00:00Z' },
  { id: 'hr_demo_14', date: '2026-10-08', weightKg: 74.7, calories: 2190, proteinG: 142, workoutType: 'Running', workoutDurationMin: 42, sleepHours: 7.6, waterLitres: 3.0, source: 'demo', createdAt: '2026-10-08T21:00:00Z' },
  { id: 'hr_demo_15', date: '2026-10-14', weightKg: 74.5, calories: 2230, proteinG: 138, workoutType: 'Strength', workoutDurationMin: 50, sleepHours: 7.4, waterLitres: 2.9, source: 'demo', createdAt: '2026-10-14T21:00:00Z' },
  { id: 'hr_demo_16', date: '2026-10-20', weightKg: 74.3, calories: 2200, proteinG: 141, workoutType: 'HIIT', workoutDurationMin: 35, sleepHours: 7.5, waterLitres: 3.0, source: 'demo', createdAt: '2026-10-20T21:00:00Z' },
  { id: 'hr_demo_17', date: '2026-10-27', weightKg: 74.1, calories: 2180, proteinG: 144, workoutType: 'Running', workoutDurationMin: 45, sleepHours: 7.7, waterLitres: 3.1, source: 'demo', createdAt: '2026-10-27T21:00:00Z' },

  // November 2026 (slight sleep dip during busy sprint, workouts maintained)
  { id: 'hr_demo_18', date: '2026-11-04', weightKg: 74.0, calories: 2250, proteinG: 139, workoutType: 'Strength', workoutDurationMin: 50, sleepHours: 7.1, waterLitres: 2.8, source: 'demo', createdAt: '2026-11-04T21:00:00Z' },
  { id: 'hr_demo_19', date: '2026-11-10', weightKg: 74.1, calories: 2310, proteinG: 134, workoutType: 'Running', workoutDurationMin: 38, sleepHours: 6.8, waterLitres: 2.6, source: 'demo', createdAt: '2026-11-10T21:00:00Z' },
  { id: 'hr_demo_20', date: '2026-11-17', weightKg: 73.9, calories: 2240, proteinG: 142, workoutType: 'Strength', workoutDurationMin: 55, sleepHours: 7.0, waterLitres: 2.9, source: 'demo', createdAt: '2026-11-17T21:00:00Z' },
  { id: 'hr_demo_21', date: '2026-11-24', weightKg: 73.7, calories: 2210, proteinG: 145, workoutType: 'Yoga', workoutDurationMin: 40, sleepHours: 7.4, waterLitres: 2.9, source: 'demo', createdAt: '2026-11-24T21:00:00Z' },

  // December 2026 (recent 18 days — dense logging)
  { id: 'hr_demo_22', date: '2026-12-02', weightKg: 73.6, calories: 2190, proteinG: 143, workoutType: 'Strength', workoutDurationMin: 55, sleepHours: 7.5, waterLitres: 2.9, source: 'demo', createdAt: '2026-12-02T21:00:00Z' },
  { id: 'hr_demo_23', date: '2026-12-05', weightKg: 73.5, calories: 2220, proteinG: 140, workoutType: 'Running', workoutDurationMin: 42, sleepHours: 7.6, waterLitres: 3.0, source: 'demo', createdAt: '2026-12-05T21:00:00Z' },
  { id: 'hr_demo_24', date: '2026-12-08', weightKg: 73.4, calories: 2260, proteinG: 136, workoutType: 'Rest', workoutDurationMin: 0, sleepHours: 7.3, waterLitres: 2.7, source: 'demo', createdAt: '2026-12-08T21:00:00Z' },
  { id: 'hr_demo_25', date: '2026-12-11', weightKg: 73.3, calories: 2170, proteinG: 146, workoutType: 'Strength', workoutDurationMin: 60, sleepHours: 7.7, waterLitres: 3.0, source: 'demo', createdAt: '2026-12-11T21:00:00Z' },
  { id: 'hr_demo_26', date: '2026-12-14', weightKg: 73.2, calories: 2200, proteinG: 144, workoutType: 'Cycling', workoutDurationMin: 45, sleepHours: 7.6, waterLitres: 2.9, source: 'demo', createdAt: '2026-12-14T21:00:00Z' },
  { id: 'hr_demo_27', date: '2026-12-17', weightKg: 73.1, calories: 2185, proteinG: 148, workoutType: 'Strength', workoutDurationMin: 55, sleepHours: 7.8, waterLitres: 3.1, source: 'demo', createdAt: '2026-12-17T21:00:00Z' },
  { id: 'hr_demo_28', date: '2026-12-18', weightKg: 73.0, calories: 2160, proteinG: 145, workoutType: 'Yoga', workoutDurationMin: 35, sleepHours: 7.7, waterLitres: 3.0, source: 'demo', createdAt: '2026-12-18T21:00:00Z' },
];

export function createDemoDataset(): AppDataset {
  return {
    transactions: DEMO_TRANSACTIONS.map((t) => ({ ...t })),
    budgets: DEMO_BUDGETS.map((b) => ({ ...b })),
    goals: DEMO_GOALS.map((g) => ({ ...g })),
    healthRecords: DEMO_HEALTH_RECORDS.map((h) => ({ ...h })),
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function createEmptyDataset(): AppDataset {
  return {
    transactions: [],
    budgets: [],
    goals: [],
    healthRecords: [],
    settings: { ...EMPTY_SETTINGS },
  };
}
