import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Brain,
  Check,
  Droplets,
  Dumbbell,
  Heart,
  Plus,
  Smile,
  Sparkles,
  Utensils,
  Wind,
} from 'lucide-react';
import { Button, Input, Label, Modal, Select } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import type { HealthRecord, UserSettings } from '@/types/domain';
import type { HealthSummary } from '@/utils/analytics';

export type BodyCategory =
  | 'heart'
  | 'brain'
  | 'kidneys'
  | 'lungs'
  | 'face'
  | 'dumbbell'
  | 'stomach';

export interface BodySelfReportedData {
  restingHr: number | null;
  restingHrHistory: { date: string; bpm: number }[];
  mood: string;
  stressLevel: number | null;
  cognitiveLoad: string;
  meditationDaysWeek: number | null;
  mentalHistory: { date: string; stress: number; mood: string }[];
  breathingSessionsWeek: number | null;
  breathingHistory: { date: string; sessions: number }[];
  skincareMorning: boolean;
  skincareEvening: boolean;
  skinProducts: string;
  skinJournalNote: string;
  mentalReflection: string;
  carbsG: number | null;
  fatG: number | null;
}

export const BODY_STORAGE_KEY = 'morrow_body_intelligence_v1';

export const EMPTY_SELF_REPORTED: BodySelfReportedData = {
  restingHr: null,
  restingHrHistory: [],
  mood: '',
  stressLevel: null,
  cognitiveLoad: '',
  meditationDaysWeek: null,
  mentalHistory: [],
  breathingSessionsWeek: null,
  breathingHistory: [],
  skincareMorning: false,
  skincareEvening: false,
  skinProducts: '',
  skinJournalNote: '',
  mentalReflection: '',
  carbsG: null,
  fatG: null,
};

export function loadBodySelfReported(): BodySelfReportedData {
  if (typeof window === 'undefined' || !window.localStorage) return EMPTY_SELF_REPORTED;
  try {
    const raw = window.localStorage.getItem(BODY_STORAGE_KEY);
    if (!raw) return EMPTY_SELF_REPORTED;
    return { ...EMPTY_SELF_REPORTED, ...JSON.parse(raw) };
  } catch {
    return EMPTY_SELF_REPORTED;
  }
}

export function persistBodySelfReported(data: BodySelfReportedData) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(BODY_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export interface CategoryMeta {
  id: BodyCategory;
  shortLabel: string;
  title: string;
  description: string;
  actionLabel: string;
  image: string;
  alt: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const BODY_CATEGORIES: CategoryMeta[] = [
  {
    id: 'heart',
    shortLabel: 'Heart',
    title: 'Cardiac Health',
    description: 'Resting heart rate, recorded trends, and cardiovascular exercise.',
    actionLabel: 'View Cardiac Health',
    image: '/images/heart.webp',
    alt: 'Realistic anatomical human heart',
    icon: Heart,
  },
  {
    id: 'brain',
    shortLabel: 'Brain',
    title: 'Mental Wellness',
    description: 'Self-reported mood, perceived stress, cognitive load, and meditation.',
    actionLabel: 'View Mental Wellness',
    image: '/images/brain.webp',
    alt: 'Realistic anatomical human brain',
    icon: Brain,
  },
  {
    id: 'kidneys',
    shortLabel: 'Kidneys',
    title: 'Hydration Intelligence',
    description: 'Daily water intake, hydration targets, and weekly consistency.',
    actionLabel: 'View Hydration History',
    image: '/images/kidneys.webp',
    alt: 'Realistic anatomical human kidneys',
    icon: Droplets,
  },
  {
    id: 'lungs',
    shortLabel: 'Lungs',
    title: 'Respiratory Fitness',
    description: 'Breathing routines, cardio endurance, and recorded activity history.',
    actionLabel: 'View Respiratory Logs',
    image: '/images/lungs.webp',
    alt: 'Realistic anatomical human lungs',
    icon: Wind,
  },
  {
    id: 'face',
    shortLabel: 'Face',
    title: 'Skin Intelligence',
    description: 'Morning & evening skincare routines, product tracking, and journal.',
    actionLabel: 'View Skin Journal',
    image: '/images/face.webp',
    alt: 'Realistic minimalist human face',
    icon: Smile,
  },
  {
    id: 'dumbbell',
    shortLabel: 'Fitness',
    title: 'Fitness Intelligence',
    description: 'Workout frequency, session duration, strength logs, and weekly goals.',
    actionLabel: 'View Fitness History',
    image: '/images/dumbbell.webp',
    alt: 'Minimalist 3D fitness dumbbell',
    icon: Dumbbell,
  },
  {
    id: 'stomach',
    shortLabel: 'Nutrition',
    title: 'Nutrition Intelligence',
    description: 'Daily calories, protein, carbohydrates, fat, and meal consistency.',
    actionLabel: 'View Nutrition Logs',
    image: '/images/stomach.webp',
    alt: 'Realistic anatomical human stomach',
    icon: Utensils,
  },
];

export interface CategoryMetricItem {
  label: string;
  value: string;
  unit?: string;
}

export interface CategoryViewModel {
  meta: CategoryMeta;
  status: string;
  hasData: boolean;
  primaryMetricLabel: string;
  primaryMetricValue: string;
  metrics: CategoryMetricItem[];
  chart: {
    kind: 'line' | 'bar' | 'area' | 'empty';
    title: string;
    subtitle: string;
    data: { label: string; value: number }[];
    unit: string;
    emptyText: string;
  };
  insight: string;
  disclaimer: string;
}

export function buildCategoryViewModel(
  category: BodyCategory,
  summary: HealthSummary,
  records: HealthRecord[],
  selfData: BodySelfReportedData,
  settings: UserSettings
): CategoryViewModel {
  const meta = BODY_CATEGORIES.find((c) => c.id === category) || BODY_CATEGORIES[0];
  const chrono = [...records].sort((a, b) => a.date.localeCompare(b.date)).slice(-12);

  const cardioRecords = chrono.filter((r) =>
    /running|cycling|hiit|walking|cardio/i.test(r.workoutType)
  );
  const strengthRecords = chrono.filter((r) =>
    /strength|weights|lift/i.test(r.workoutType)
  );
  const activeWorkouts = chrono.filter(
    (r) => r.workoutType && r.workoutType.toLowerCase() !== 'rest' && (r.workoutDurationMin ?? 0) > 0
  );

  switch (category) {
    case 'heart': {
      const hrPoints = selfData.restingHrHistory.map((p) => ({
        label: p.date.slice(5),
        value: p.bpm,
      }));
      const latestHr = selfData.restingHr ?? (hrPoints.length > 0 ? hrPoints[hrPoints.length - 1].value : null);
      const hasAny = latestHr !== null || cardioRecords.length > 0;
      return {
        meta,
        status: latestHr !== null ? `${latestHr} bpm` : cardioRecords.length > 0 ? 'Cardio Logged' : 'Not logged',
        hasData: hasAny,
        primaryMetricLabel: 'Resting HR',
        primaryMetricValue: latestHr !== null ? `${latestHr} bpm` : 'Not logged',
        metrics: [
          { label: 'Resting Heart Rate', value: latestHr !== null ? `${latestHr}` : 'Not logged', unit: latestHr !== null ? 'bpm' : undefined },
          { label: 'Cardio Sessions', value: `${cardioRecords.length}`, unit: 'logged' },
          { label: 'Workout Frequency', value: summary.workoutFrequencyPerWeek !== null ? `${summary.workoutFrequencyPerWeek}` : 'Not logged', unit: summary.workoutFrequencyPerWeek !== null ? '/ wk' : undefined },
        ],
        chart: {
          kind: hrPoints.length >= 2 ? 'line' : cardioRecords.length >= 2 ? 'bar' : 'empty',
          title: hrPoints.length >= 2 ? 'Recorded Heart-Rate History' : 'Cardiovascular Activity Trend',
          subtitle: hrPoints.length >= 2 ? 'Self-logged resting HR (bpm)' : 'Cardio session minutes logged',
          data:
            hrPoints.length >= 2
              ? hrPoints
              : cardioRecords.map((r) => ({ label: r.date.slice(5), value: r.workoutDurationMin ?? 0 })),
          unit: hrPoints.length >= 2 ? 'bpm' : 'min',
          emptyText: 'No resting heart-rate entries logged yet. Click "Add Record" to log your resting HR.',
        },
        insight:
          latestHr !== null
            ? `Latest logged resting heart rate is ${latestHr} bpm alongside ${cardioRecords.length} cardio session(s) in this period.`
            : cardioRecords.length > 0
              ? `${cardioRecords.length} cardio session(s) recorded. Log resting heart rate to track resting trends.`
              : 'Not logged yet. Add a resting heart-rate entry or cardio workout to unlock observations.',
        disclaimer: 'Informational tracking only. No live ECG monitoring or medical diagnosis.',
      };
    }

    case 'brain': {
      const hasAny =
        Boolean(selfData.mood) ||
        selfData.stressLevel !== null ||
        selfData.meditationDaysWeek !== null ||
        Boolean(selfData.cognitiveLoad);
      const mentalPoints = selfData.mentalHistory.map((m) => ({
        label: m.date.slice(5),
        value: m.stress,
      }));
      return {
        meta,
        status: hasAny ? selfData.mood || `Stress ${selfData.stressLevel}/10` : 'Not logged',
        hasData: hasAny,
        primaryMetricLabel: 'Perceived Stress',
        primaryMetricValue: selfData.stressLevel !== null ? `${selfData.stressLevel} / 10` : 'Not logged',
        metrics: [
          { label: 'Mood', value: selfData.mood || 'Not logged' },
          { label: 'Stress', value: selfData.stressLevel !== null ? `${selfData.stressLevel} / 10` : 'Not logged' },
          { label: 'Cognitive Load', value: selfData.cognitiveLoad || 'Not logged' },
        ],
        chart: {
          kind: mentalPoints.length >= 2 ? 'line' : 'empty',
          title: 'Mood & Stress History',
          subtitle: 'Self-reported perceived stress (1–10)',
          data: mentalPoints,
          unit: '/10',
          emptyText: 'No mental wellness check-ins recorded yet. Add a record to build your stress & mood history.',
        },
        insight: hasAny
          ? `Latest self-reported state: ${selfData.mood || 'Mood not set'}, stress ${selfData.stressLevel ?? '—'}/10, meditation ${selfData.meditationDaysWeek ?? 0} day(s)/wk.`
          : 'Not logged yet. Record mood, perceived stress, or meditation consistency to see reflections.',
        disclaimer: 'Self-reported reflections for personal awareness — not clinical assessment.',
      };
    }

    case 'kidneys': {
      const waterPoints = chrono
        .filter((r) => r.waterLitres !== null && r.waterLitres > 0)
        .map((r) => ({ label: r.date.slice(5), value: r.waterLitres as number }));
      const latestWater = waterPoints.length > 0 ? waterPoints[waterPoints.length - 1].value : null;
      const pct =
        summary.avgWaterLitres !== null && settings.dailyWaterTarget > 0
          ? Math.round((summary.avgWaterLitres / settings.dailyWaterTarget) * 100)
          : null;
      return {
        meta,
        status: latestWater !== null ? `${latestWater} L today` : 'Not logged',
        hasData: waterPoints.length > 0,
        primaryMetricLabel: 'Daily Target',
        primaryMetricValue: `${settings.dailyWaterTarget} L`,
        metrics: [
          { label: "Latest Water Intake", value: latestWater !== null ? `${latestWater}` : 'Not logged', unit: latestWater !== null ? 'L' : undefined },
          { label: 'Daily Hydration Target', value: `${settings.dailyWaterTarget}`, unit: 'L' },
          { label: 'Weekly Consistency', value: pct !== null ? `${Math.min(100, pct)}%` : 'Not logged' },
        ],
        chart: {
          kind: waterPoints.length >= 1 ? 'bar' : 'empty',
          title: 'Water Consumption History',
          subtitle: 'Logged daily water intake (litres)',
          data: waterPoints,
          unit: 'L',
          emptyText: 'No water intake entries logged yet. Click "Add Record" to start tracking hydration.',
        },
        insight:
          summary.avgWaterLitres !== null && pct !== null
            ? `Averaging ${summary.avgWaterLitres} L/day (${pct}% of your ${settings.dailyWaterTarget} L target) across ${waterPoints.length} logged day(s).`
            : 'Not logged yet. Add daily water intake records to track hydration consistency.',
        disclaimer: 'Water intake measurements track hydration habits only and do not diagnose kidney function.',
      };
    }

    case 'lungs': {
      const breathPoints = selfData.breathingHistory.map((b) => ({
        label: b.date.slice(5),
        value: b.sessions,
      }));
      const hasAny = cardioRecords.length > 0 || selfData.breathingSessionsWeek !== null;
      return {
        meta,
        status: hasAny ? `${cardioRecords.length} cardio` : 'Not logged',
        hasData: hasAny,
        primaryMetricLabel: 'Breathing / wk',
        primaryMetricValue:
          selfData.breathingSessionsWeek !== null
            ? `${selfData.breathingSessionsWeek} sess.`
            : 'Not logged',
        metrics: [
          { label: 'Breathing Exercises', value: selfData.breathingSessionsWeek !== null ? `${selfData.breathingSessionsWeek}` : 'Not logged', unit: selfData.breathingSessionsWeek !== null ? '/ wk' : undefined },
          { label: 'Cardio Endurance', value: `${cardioRecords.length}`, unit: 'sessions' },
          { label: 'SpO₂ / Lung Function', value: 'Not logged' },
        ],
        chart: {
          kind:
            breathPoints.length >= 2
              ? 'bar'
              : cardioRecords.length >= 1
                ? 'bar'
                : 'empty',
          title:
            breathPoints.length >= 2
              ? 'Breathing Routine History'
              : 'Cardio Endurance History',
          subtitle:
            breathPoints.length >= 2
              ? 'Logged breathing sessions'
              : 'Endurance workout duration (min)',
          data:
            breathPoints.length >= 2
              ? breathPoints
              : cardioRecords.map((r) => ({
                  label: r.date.slice(5),
                  value: r.workoutDurationMin ?? 0,
                })),
          unit: breathPoints.length >= 2 ? 'sess.' : 'min',
          emptyText: 'No breathing or cardio endurance entries logged yet.',
        },
        insight: hasAny
          ? `${cardioRecords.length} cardio endurance session(s) recorded and ${selfData.breathingSessionsWeek ?? 0} breathing session(s)/wk self-reported.`
          : 'Not logged yet. Add cardio workouts or breathing sessions to monitor respiratory fitness habits.',
        disclaimer: 'Oxygen saturation and lung-function metrics are never fabricated.',
      };
    }

    case 'face': {
      const done = (selfData.skincareMorning ? 1 : 0) + (selfData.skincareEvening ? 1 : 0);
      const hasAny =
        done > 0 || Boolean(selfData.skinJournalNote) || Boolean(selfData.skinProducts);
      return {
        meta,
        status: hasAny ? `${done} / 2 Done` : 'Not logged',
        hasData: hasAny,
        primaryMetricLabel: 'Routine Consistency',
        primaryMetricValue: `${Math.round((done / 2) * 100)}%`,
        metrics: [
          { label: 'Morning Routine', value: selfData.skincareMorning ? 'Completed' : 'Not logged' },
          { label: 'Evening Routine', value: selfData.skincareEvening ? 'Completed' : 'Not logged' },
          { label: 'Products Tracked', value: selfData.skinProducts ? selfData.skinProducts.split(',').length.toString() : 'Not logged' },
        ],
        chart: {
          kind: 'bar',
          title: 'Daily Skincare Checklist',
          subtitle: 'Morning vs Evening routine completion',
          data: [
            { label: 'Morning', value: selfData.skincareMorning ? 100 : 0 },
            { label: 'Evening', value: selfData.skincareEvening ? 100 : 0 },
          ],
          unit: '%',
          emptyText: 'Log your morning or evening routine to start tracking skin consistency.',
        },
        insight: selfData.skinJournalNote
          ? `Latest skin journal note: "${selfData.skinJournalNote}".`
          : hasAny
            ? `${done} of 2 daily skincare steps completed today.`
            : 'Not logged yet. Track morning/evening routines, products, and journal notes.',
        disclaimer: 'Personal skincare tracking only — not dermatological advice.',
      };
    }

    case 'dumbbell': {
      const workoutPoints = activeWorkouts.map((r) => ({
        label: r.date.slice(5),
        value: r.workoutDurationMin ?? 0,
      }));
      const avgDur =
        activeWorkouts.length > 0
          ? Math.round(
              activeWorkouts.reduce((acc, r) => acc + (r.workoutDurationMin ?? 0), 0) /
                activeWorkouts.length
            )
          : null;
      return {
        meta,
        status: activeWorkouts.length > 0 ? `${activeWorkouts.length} Sessions` : 'Not logged',
        hasData: activeWorkouts.length > 0,
        primaryMetricLabel: 'Weekly Target',
        primaryMetricValue: `${settings.weeklyWorkoutTarget} / wk`,
        metrics: [
          { label: 'Workout Frequency', value: summary.workoutFrequencyPerWeek !== null ? `${summary.workoutFrequencyPerWeek}` : 'Not logged', unit: summary.workoutFrequencyPerWeek !== null ? '/ wk' : undefined },
          { label: 'Avg Duration', value: avgDur !== null ? `${avgDur}` : 'Not logged', unit: avgDur !== null ? 'min' : undefined },
          { label: 'Strength Sessions', value: `${strengthRecords.length}`, unit: 'logged' },
        ],
        chart: {
          kind: workoutPoints.length >= 1 ? 'bar' : 'empty',
          title: 'Exercise Duration History',
          subtitle: 'Active workout session minutes',
          data: workoutPoints,
          unit: 'min',
          emptyText: 'No workout sessions logged yet. Click "Add Record" to log training.',
        },
        insight:
          activeWorkouts.length > 0
            ? `${activeWorkouts.length} active session(s) logged (${strengthRecords.length} strength) averaging ${avgDur ?? 0} min per session against your ${settings.weeklyWorkoutTarget}/wk target.`
            : 'Not logged yet. Add workouts to track frequency, duration, and consistency.',
        disclaimer: 'Tracks logged workout entries and personal fitness goals.',
      };
    }

    case 'stomach': {
      const calPoints = chrono
        .filter((r) => r.calories !== null && r.calories > 0)
        .map((r) => ({ label: r.date.slice(5), value: r.calories as number }));
      const hasAny = summary.avgCalories !== null || summary.avgProteinG !== null;
      return {
        meta,
        status: summary.avgCalories !== null ? `${summary.avgCalories.toLocaleString()} kcal` : 'Not logged',
        hasData: hasAny,
        primaryMetricLabel: 'Protein Goal',
        primaryMetricValue: `${settings.dailyProteinTarget} g`,
        metrics: [
          { label: 'Daily Calories', value: summary.avgCalories !== null ? `${summary.avgCalories.toLocaleString()}` : 'Not logged', unit: summary.avgCalories !== null ? 'kcal' : undefined },
          { label: 'Protein Intake', value: summary.avgProteinG !== null ? `${summary.avgProteinG}` : 'Not logged', unit: summary.avgProteinG !== null ? 'g' : undefined },
          { label: 'Carbs / Fat', value: selfData.carbsG !== null || selfData.fatG !== null ? `${selfData.carbsG ?? '—'}g / ${selfData.fatG ?? '—'}g` : 'Not logged' },
        ],
        chart: {
          kind: calPoints.length >= 1 ? 'area' : 'empty',
          title: 'Daily Calorie History',
          subtitle: 'Recorded caloric intake (kcal)',
          data: calPoints,
          unit: 'kcal',
          emptyText: 'No nutrition entries logged yet. Add calories & protein to track trends.',
        },
        insight: hasAny
          ? `Averaging ${summary.avgCalories ?? '—'} kcal and ${summary.avgProteinG ?? '—'}g protein/day (${summary.proteinTargetHitRatePct ?? 0}% protein target hit rate).`
          : 'Not logged yet. Add daily meals, calories, and protein to track nutrition consistency.',
        disclaimer: 'General nutrition tracking only — not dietary or medical prescription.',
      };
    }
  }
}

interface BodyIntelligenceCardProps {
  selectedCategory: BodyCategory;
  onSelectCategory: (cat: BodyCategory) => void;
  viewModel: CategoryViewModel;
  isLight: boolean;
  onOpenEditor: () => void;
}

export function BodyIntelligenceCard({
  selectedCategory,
  onSelectCategory,
  viewModel,
  isLight,
  onOpenEditor,
}: BodyIntelligenceCardProps) {
  const { meta } = viewModel;

  return (
    <div
      className={cn(
        'health-card relative flex min-h-[560px] lg:min-h-[680px] flex-col justify-between overflow-hidden p-5 sm:p-6'
      )}
    >
      {/* Top Stage: Navigation + Open Anatomical Visualisation */}
      <div className="relative flex flex-1 flex-col sm:flex-row items-center gap-4 sm:gap-5 min-h-[360px] sm:min-h-[420px]">
        {/* A. Category Navigation (horizontal scrollable on mobile, vertical rail on tablet/desktop) */}
        <div
          role="tablist"
          aria-label="Interactive body intelligence categories"
          className={cn(
            'flex w-full sm:w-auto flex-row sm:flex-col items-center gap-1.5 overflow-x-auto sm:overflow-visible rounded-full border p-1.5 shrink-0 backdrop-blur-sm',
            isLight
              ? 'border-[#E5E9E1] bg-[#F8F9F6]/90'
              : 'border-[#303830] bg-[#171B17]/90'
          )}
        >
          {BODY_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                role="tab"
                type="button"
                aria-selected={isSelected}
                aria-label={`${cat.shortLabel} — ${cat.title}`}
                title={`${cat.shortLabel} — ${cat.title}`}
                onClick={() => onSelectCategory(cat.id)}
                className={cn(
                  'morrow-press flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer',
                  isSelected
                    ? 'bg-[#789575] text-white shadow-sm'
                    : isLight
                      ? 'text-[#747A73] hover:bg-[#E5E8CE]/75 hover:text-[#252A25]'
                      : 'text-[#929B91] hover:bg-[#242C24] hover:text-[#F1F3ED]'
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
              </button>
            );
          })}
        </div>

        {/* B. Central Anatomical Visualisation (clean, borderless stage) */}
        <div className="flex flex-1 items-center justify-center py-4 sm:py-6 min-h-[280px] sm:min-h-[380px] w-full">
          <div
            key={meta.id}
            className="morrow-modal-enter flex items-center justify-center"
          >
            <img
              src={meta.image}
              alt={meta.alt}
              width={400}
              height={400}
              decoding="async"
              className={cn(
                'h-[260px] w-[260px] sm:h-[340px] sm:w-[340px] xl:h-[390px] xl:w-[390px] object-contain select-none transition-transform duration-300',
                isLight
                  ? 'drop-shadow-[0_22px_34px_rgba(37,42,37,0.12)]'
                  : 'drop-shadow-[0_24px_38px_rgba(0,0,0,0.62)]'
              )}
            />
          </div>
        </div>
      </div>

      {/* C. Spacious Bottom Intelligence Information Panel */}
      <div
        key={`ctx_${meta.id}`}
        className={cn(
          'morrow-modal-enter mt-5 rounded-[14px] border p-5 transition-colors duration-200',
          isLight
            ? 'border-[#E5E9E1] bg-[#F8F9F6] text-[#252A25]'
            : 'border-[#303830] bg-[#171B17] text-[#F1F3ED]'
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#789575]" />
              <span
                className={cn(
                  'text-[12px] font-medium tracking-wide uppercase',
                  isLight ? 'text-[#747A73]' : 'text-[#929B91]'
                )}
              >
                {meta.title}
              </span>
            </div>
            <p className="mt-1.5 text-[24px] font-semibold tracking-tight tabular-nums leading-tight">
              {viewModel.status}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenEditor}
            className={cn(
              'morrow-press inline-flex shrink-0 items-center gap-1.5 rounded-[10px] border px-3.5 py-2 text-[12.5px] font-medium cursor-pointer',
              isLight
                ? 'border-[#D6DDD0] bg-[#E5E8CE] text-[#252A25] hover:bg-[#D9DEC0]'
                : 'border-[#384238] bg-[#242C24] text-[#E5E8CE] hover:bg-[#2E382E]'
            )}
          >
            {viewModel.hasData ? 'Update Record' : 'Add Record'}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <p
          className={cn(
            'mt-2.5 text-[13.5px] leading-relaxed',
            isLight ? 'text-[#747A73]' : 'text-[#929B91]'
          )}
        >
          {meta.description}
        </p>

        <div
          className={cn(
            'mt-4 flex items-center justify-between border-t pt-3.5 text-[13px]',
            isLight ? 'border-[#E5E9E1]' : 'border-[#303830]'
          )}
        >
          <span className={isLight ? 'text-[#747A73]' : 'text-[#929B91]'}>
            {viewModel.primaryMetricLabel}
          </span>
          <span className="font-semibold tabular-nums">
            {viewModel.primaryMetricValue}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Dynamic Contextual Intelligence Panel (replaces static Heart Rate card so ALL
 * metrics, chart, AI insight, and action button update when an organ icon is selected!)
 */
export function BodyCategoryContextPanel({
  viewModel,
  isLight,
  onAddRecord,
}: {
  viewModel: CategoryViewModel;
  isLight: boolean;
  onAddRecord: () => void;
}) {
  const { meta, metrics, chart, insight, disclaimer } = viewModel;
  const Icon = meta.icon;
  const gridStroke = isLight ? '#ECEFE8' : '#283028';
  const tickColor = isLight ? '#747A73' : '#929B91';
  const tooltipStyle: React.CSSProperties = {
    backgroundColor: isLight ? '#FFFFFF' : '#171B17',
    border: `1px solid ${isLight ? '#E5E9E1' : '#303830'}`,
    borderRadius: 10,
    color: isLight ? '#252A25' : '#F1F3ED',
    fontSize: 12,
  };

  return (
    <div key={`panel_${meta.id}`} className="health-card morrow-modal-enter flex flex-col justify-between p-5">
      <div>
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[var(--h-border)] bg-[var(--h-surface-soft)] text-[#789575]">
              <Icon className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold tracking-tight text-[var(--h-text)]">
                {meta.title}
              </h2>
              <p className="text-[11.5px] text-[var(--h-muted)]">{meta.description}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onAddRecord}
            className="morrow-press inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--h-border)] bg-[#E5E8CE]/80 px-3 text-[12px] font-medium text-[#252A25] hover:bg-[#E5E8CE] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {viewModel.hasData ? meta.actionLabel : 'Add Record'}
          </button>
        </div>

        {/* Dynamic Category Metric Tiles */}
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {metrics.map((m) => (
            <div
              key={m.label}
              className="rounded-[10px] border border-[var(--h-border)] bg-[var(--h-surface-soft)] p-2.5"
            >
              <p className="truncate text-[11px] font-medium text-[var(--h-muted)]">{m.label}</p>
              <p className="mt-1 truncate text-[15px] font-semibold text-[var(--h-text)] tabular-nums">
                {m.value}{' '}
                {m.unit && (
                  <span className="text-[11px] font-normal text-[var(--h-muted)]">{m.unit}</span>
                )}
              </p>
            </div>
          ))}
        </div>

        {/* Dynamic Category Trend Chart */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
            <span className="font-medium text-[var(--h-text)]">{chart.title}</span>
            <span className="text-[var(--h-muted)]">{chart.subtitle}</span>
          </div>

          {chart.kind === 'empty' || chart.data.length === 0 ? (
            <div className="flex h-[120px] flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-[var(--h-border)] bg-[var(--h-surface-soft)] px-4 text-center text-[12px] text-[var(--h-muted)]">
              <span>{chart.emptyText}</span>
              <button
                type="button"
                onClick={onAddRecord}
                className="font-medium text-[#789575] hover:underline cursor-pointer"
              >
                Add Record
              </button>
            </div>
          ) : (
            <div className="h-[120px]">
              <ResponsiveContainer width="100%" height="100%">
                {chart.kind === 'bar' ? (
                  <BarChart data={chart.data} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: tickColor }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10.5, fill: tickColor }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v: number) => `${v} ${chart.unit}`} contentStyle={tooltipStyle} />
                    <Bar dataKey="value" name={chart.title} fill="#789575" radius={[4, 4, 0, 0]} maxBarSize={24} />
                  </BarChart>
                ) : chart.kind === 'area' ? (
                  <AreaChart data={chart.data} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: tickColor }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10.5, fill: tickColor }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v: number) => `${v} ${chart.unit}`} contentStyle={tooltipStyle} />
                    <Area type="monotone" dataKey="value" name={chart.title} stroke="#789575" strokeWidth={2} fill="#789575" fillOpacity={isLight ? 0.16 : 0.25} />
                  </AreaChart>
                ) : (
                  <LineChart data={chart.data} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: tickColor }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10.5, fill: tickColor }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v: number) => `${v} ${chart.unit}`} contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="value" name={chart.title} stroke="#789575" strokeWidth={2.2} dot={{ r: 3, fill: '#789575' }} />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Category-Specific AI Insight + Disclaimer */}
      <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-[var(--h-border)] bg-[var(--h-surface-soft)] px-3 py-2.5 text-[11.5px]">
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#789575]" />
        <div>
          <p className="font-medium text-[var(--h-text)]">{insight}</p>
          <p className="mt-0.5 text-[10.5px] text-[var(--h-muted)]">{disclaimer}</p>
        </div>
      </div>
    </div>
  );
}

/**
 * Category-aware manual entry modal for self-reported categories.
 */
export function BodyCategoryEditorModal({
  open,
  onClose,
  category,
  selfData,
  onSaveSelfData,
  onOpenDailyHealthModal,
}: {
  open: boolean;
  onClose: () => void;
  category: BodyCategory;
  selfData: BodySelfReportedData;
  onSaveSelfData: (patch: Partial<BodySelfReportedData>) => void;
  onOpenDailyHealthModal: () => void;
}) {
  const meta = BODY_CATEGORIES.find((c) => c.id === category) || BODY_CATEGORIES[0];
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${meta.title} — Log Data`}
      description="Self-reported values persist locally in your browser."
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-[10px] border border-[#303830] bg-[#171B17] p-3">
          <img src={meta.image} alt={meta.alt} width={48} height={48} loading="lazy" decoding="async" className="h-12 w-12 shrink-0 object-contain" />
          <div>
            <p className="text-[14px] font-semibold text-[#F1F3ED]">{meta.title}</p>
            <p className="text-[12px] text-[#9EA79D]">{meta.description}</p>
          </div>
        </div>

        {category === 'heart' && (
          <div className="space-y-3">
            <Label htmlFor="bi-hr-val">Resting Heart Rate (bpm)</Label>
            <div className="flex gap-2">
              <Input
                id="bi-hr-val"
                type="number"
                min={35}
                max={140}
                placeholder="e.g. 64"
                value={selfData.restingHr ?? ''}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  const nextHist =
                    val !== null
                      ? [
                          ...selfData.restingHrHistory.filter((p) => p.date !== today),
                          { date: today, bpm: val },
                        ].slice(-14)
                      : selfData.restingHrHistory;
                  onSaveSelfData({ restingHr: val, restingHrHistory: nextHist });
                }}
              />
            </div>
            <p className="text-[11.5px] text-[#9EA79D]">
              Each entry appends today&apos;s resting HR point to your trend chart.
            </p>
          </div>
        )}

        {category === 'brain' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="bi-mood">Mood</Label>
                <Select
                  id="bi-mood"
                  value={selfData.mood}
                  onChange={(e) => onSaveSelfData({ mood: e.target.value })}
                >
                  <option value="">Select mood...</option>
                  <option value="Calm">Calm</option>
                  <option value="Focused">Focused</option>
                  <option value="Energized">Energized</option>
                  <option value="Tired">Tired</option>
                  <option value="Stressed">Stressed</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="bi-stress">Perceived Stress (1–10)</Label>
                <Input
                  id="bi-stress"
                  type="number"
                  min={1}
                  max={10}
                  value={selfData.stressLevel ?? ''}
                  onChange={(e) => {
                    const val = e.target.value ? Number(e.target.value) : null;
                    const nextHist =
                      val !== null
                        ? [
                            ...selfData.mentalHistory.filter((p) => p.date !== today),
                            { date: today, stress: val, mood: selfData.mood || 'Logged' },
                          ].slice(-14)
                        : selfData.mentalHistory;
                    onSaveSelfData({ stressLevel: val, mentalHistory: nextHist });
                  }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="bi-cog">Cognitive Load</Label>
                <Select
                  id="bi-cog"
                  value={selfData.cognitiveLoad}
                  onChange={(e) => onSaveSelfData({ cognitiveLoad: e.target.value })}
                >
                  <option value="">Select...</option>
                  <option value="Light">Light</option>
                  <option value="Moderate">Moderate</option>
                  <option value="Heavy">Heavy</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="bi-med">Meditation Days / wk</Label>
                <Input
                  id="bi-med"
                  type="number"
                  min={0}
                  max={7}
                  value={selfData.meditationDaysWeek ?? ''}
                  onChange={(e) =>
                    onSaveSelfData({
                      meditationDaysWeek: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </div>
            </div>
          </div>
        )}

        {category === 'lungs' && (
          <div className="space-y-3">
            <Label htmlFor="bi-breath">Breathing Exercise Sessions / Week</Label>
            <Input
              id="bi-breath"
              type="number"
              min={0}
              max={30}
              value={selfData.breathingSessionsWeek ?? ''}
              onChange={(e) => {
                const val = e.target.value ? Number(e.target.value) : null;
                const nextHist =
                  val !== null
                    ? [
                        ...selfData.breathingHistory.filter((p) => p.date !== today),
                        { date: today, sessions: val },
                      ].slice(-14)
                    : selfData.breathingHistory;
                onSaveSelfData({ breathingSessionsWeek: val, breathingHistory: nextHist });
              }}
            />
          </div>
        )}

        {category === 'face' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onSaveSelfData({ skincareMorning: !selfData.skincareMorning })}
                className={cn(
                  'morrow-press inline-flex items-center gap-2 rounded-[8px] border px-3 py-2 text-[13px] cursor-pointer',
                  selfData.skincareMorning
                    ? 'border-[#789575] bg-[#789575]/20 text-[#E5E8CE]'
                    : 'border-[#303830] bg-[#171B17] text-[#9EA79D]'
                )}
              >
                {selfData.skincareMorning && <Check className="h-3.5 w-3.5 text-[#789575]" />}
                Morning Routine
              </button>
              <button
                type="button"
                onClick={() => onSaveSelfData({ skincareEvening: !selfData.skincareEvening })}
                className={cn(
                  'morrow-press inline-flex items-center gap-2 rounded-[8px] border px-3 py-2 text-[13px] cursor-pointer',
                  selfData.skincareEvening
                    ? 'border-[#789575] bg-[#789575]/20 text-[#E5E8CE]'
                    : 'border-[#303830] bg-[#171B17] text-[#9EA79D]'
                )}
              >
                {selfData.skincareEvening && <Check className="h-3.5 w-3.5 text-[#789575]" />}
                Evening Routine
              </button>
            </div>
            <div>
              <Label htmlFor="bi-prod">Products (comma-separated)</Label>
              <Input
                id="bi-prod"
                placeholder="Cleanser, Vitamin C, SPF 50"
                value={selfData.skinProducts}
                onChange={(e) => onSaveSelfData({ skinProducts: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="bi-skin-note">Skin Journal Note</Label>
              <Input
                id="bi-skin-note"
                placeholder="How your skin felt today..."
                value={selfData.skinJournalNote}
                onChange={(e) => onSaveSelfData({ skinJournalNote: e.target.value })}
              />
            </div>
          </div>
        )}

        {category === 'stomach' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="bi-carbs">Carbohydrates (g / day)</Label>
              <Input
                id="bi-carbs"
                type="number"
                min={0}
                max={800}
                value={selfData.carbsG ?? ''}
                onChange={(e) =>
                  onSaveSelfData({ carbsG: e.target.value ? Number(e.target.value) : null })
                }
              />
            </div>
            <div>
              <Label htmlFor="bi-fat">Fat (g / day)</Label>
              <Input
                id="bi-fat"
                type="number"
                min={0}
                max={300}
                value={selfData.fatG ?? ''}
                onChange={(e) =>
                  onSaveSelfData({ fatG: e.target.value ? Number(e.target.value) : null })
                }
              />
            </div>
          </div>
        )}

        {(category === 'kidneys' || category === 'dumbbell' || category === 'stomach') && (
          <div className="pt-1">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose();
                onOpenDailyHealthModal();
              }}
            >
              Open Full Daily Health Log Form
            </Button>
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-[#303830]">
          <Button onClick={onClose}>Done</Button>
        </div>
      </div>
    </Modal>
  );
}
