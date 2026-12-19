import React from 'react';
import {
  Area,
  AreaChart,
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
  Activity,
  ArrowDown,
  ArrowUp,
  Calendar,
  ChevronRight,
  Download,
  Droplets,
  Dumbbell,
  FileText,
  Flame,
  Moon,
  Pencil,
  Plus,
  Scale,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Utensils,
} from 'lucide-react';
import { CSVImportModal, downloadCSVTemplate } from '@/components/csv/CSVImportModal';
import {
  BodyCategoryContextPanel,
  BodyCategoryEditorModal,
  BodyIntelligenceCard,
  buildCategoryViewModel,
  loadBodySelfReported,
  persistBodySelfReported,
  type BodyCategory,
  type BodySelfReportedData,
} from '@/components/health/BodyIntelligenceCard';
import { HealthRecordsSection } from '@/components/health/HealthRecordsSection';
import {
  Button,
  Input,
  Label,
  Modal,
  Select,
} from '@/components/ui/primitives';
import { WORKOUT_TYPES } from '@/data/demoData';
import { cn, formatDisplayDate, generateId, sanitizeText } from '@/lib/utils';
import type {
  AppDataset,
  DateRangeFilter,
  HealthRecord,
  NavigationTab,
} from '@/types/domain';
import {
  computeHealthSummary,
  filterRecordsByDate,
  getTodayISO,
} from '@/utils/analytics';

interface HealthPageProps {
  dataset: AppDataset;
  onAddRecord: (record: HealthRecord) => void;
  onUpdateRecord: (record: HealthRecord) => void;
  onDeleteRecord: (id: string) => void;
  onImportRecords: (records: HealthRecord[]) => void;
  healthTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigate?: (tab: NavigationTab) => void;
}

interface HealthDocument {
  id: string;
  name: string;
  fileType: string;
  sizeLabel: string;
  date: string;
}

type ClinicalView = 'clinical' | 'wellness' | 'fitness';
type BodyTab = 'weight' | 'bodyFat' | 'muscleMass';

const DOCS_STORAGE_KEY = 'morrow_health_documents_v1';

function formatHoursMinutes(hours: number | null): string {
  if (hours === null || Number.isNaN(hours)) return '—';
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function loadHealthDocs(): HealthDocument[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(DOCS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function HealthPage({
  dataset,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  onImportRecords,
  healthTheme,
  onToggleTheme,
  onNavigate,
}: HealthPageProps) {
  const { healthRecords, settings } = dataset;
  const isLight = healthTheme === 'light';

  const [period, setPeriod] = React.useState<DateRangeFilter['period']>('ytd');
  const [clinicalView, setClinicalView] = React.useState<ClinicalView>('clinical');
  const [selectedCategory, setSelectedCategory] = React.useState<BodyCategory>('heart');
  const [bodyEditorOpen, setBodyEditorOpen] = React.useState(false);
  const [bodySelfData, setBodySelfData] = React.useState<BodySelfReportedData>(() =>
    loadBodySelfReported()
  );

  const handleSaveBodySelfData = React.useCallback(
    (patch: Partial<BodySelfReportedData>) => {
      setBodySelfData((prev) => {
        const next = { ...prev, ...patch };
        persistBodySelfReported(next);
        return next;
      });
    },
    []
  );
  const [bodyTab, setBodyTab] = React.useState<BodyTab>('weight');
  const [showLogTable, setShowLogTable] = React.useState(false);
  const [logPage, setLogPage] = React.useState(1);
  const LOG_PAGE_SIZE = 50;

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<HealthRecord | null>(null);
  const [csvOpen, setCsvOpen] = React.useState(false);

  // Documents organizer (metadata only — never executes uploaded files)
  const [documents, setDocuments] = React.useState<HealthDocument[]>(() =>
    loadHealthDocs()
  );
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!settings.isDemoData && documents.length > 0 && documents.every((d) => d.id.startsWith('doc_'))) {
      setDocuments([]);
    }
  }, [settings.isDemoData, documents]);

  const handleUploadDoc = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) return;
    const ext = (file.name.split('.').pop() || 'FILE').toUpperCase().slice(0, 6);
    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    const nextDoc: HealthDocument = {
      id: `udoc_${Date.now()}`,
      name: sanitizeText(file.name.replace(/\.[^.]+$/, ''), 60) || 'Health Record',
      fileType: ext,
      sizeLabel,
      date: getTodayISO(),
    };
    const next = [nextDoc, ...documents];
    setDocuments(next);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
    }
    e.target.value = '';
  };

  const handleDeleteDoc = (id: string) => {
    const next = documents.filter((d) => d.id !== id);
    setDocuments(next);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
  };

  const filteredRecords = React.useMemo(
    () => filterRecordsByDate(healthRecords, { period }),
    [healthRecords, period]
  );

  const chronological = React.useMemo(
    () => [...filteredRecords].sort((a, b) => a.date.localeCompare(b.date)),
    [filteredRecords]
  );

  const summary = React.useMemo(
    () => computeHealthSummary(filteredRecords, settings),
    [filteredRecords, settings]
  );

  // Split first vs second half for honest previous-period deltas
  const mid = Math.floor(chronological.length / 2);
  const prevHalf = mid > 0 ? chronological.slice(0, mid) : [];
  const currHalf = mid > 0 ? chronological.slice(mid) : chronological;
  const prevSummary = React.useMemo(
    () => computeHealthSummary(prevHalf, settings),
    [prevHalf, settings]
  );
  const currSummary = React.useMemo(
    () => computeHealthSummary(currHalf, settings),
    [currHalf, settings]
  );

  const weightDelta =
    summary.weightDeltaKg !== null ? summary.weightDeltaKg : null;
  const calDelta =
    currSummary.avgCalories !== null && prevSummary.avgCalories !== null
      ? currSummary.avgCalories - prevSummary.avgCalories
      : null;
  const proteinDelta =
    currSummary.avgProteinG !== null && prevSummary.avgProteinG !== null
      ? currSummary.avgProteinG - prevSummary.avgProteinG
      : null;
  const sleepDeltaMin =
    currSummary.avgSleepHours !== null && prevSummary.avgSleepHours !== null
      ? Math.round((currSummary.avgSleepHours - prevSummary.avgSleepHours) * 60)
      : null;
  const waterDelta =
    currSummary.avgWaterLitres !== null && prevSummary.avgWaterLitres !== null
      ? Number((currSummary.avgWaterLitres - prevSummary.avgWaterLitres).toFixed(1))
      : null;

  // Sparkline & Chart series from actual records
  const sparkData = React.useMemo(
    () =>
      chronological.slice(-12).map((r, i) => ({
        idx: i,
        date: r.date.slice(5),
        weightKg: r.weightKg,
        calories: r.calories,
        proteinG: r.proteinG,
        sleepHours: r.sleepHours,
        waterLitres: r.waterLitres,
        workoutMin: r.workoutDurationMin ?? 0,
      })),
    [chronological]
  );

  // Centralized view model derived from single selectedCategory state
  const bodyViewModel = React.useMemo(
    () =>
      buildCategoryViewModel(
        selectedCategory,
        summary,
        filteredRecords,
        bodySelfData,
        settings
      ),
    [selectedCategory, summary, filteredRecords, bodySelfData, settings]
  );

  const totalWorkoutMinutes = React.useMemo(
    () =>
      chronological.reduce((acc, r) => acc + (r.workoutDurationMin ?? 0), 0),
    [chronological]
  );

  // Strictly real logged macros — never guesses unlogged Carbs/Fat splits
  const nutritionData = React.useMemo(() => {
    const protG = summary.avgProteinG ?? 0;
    const carbsG = bodySelfData.carbsG ?? 0;
    const fatG = bodySelfData.fatG ?? 0;
    const items: { name: string; grams: number; pct: number; color: string }[] = [];
    const sumG = protG + carbsG + fatG;
    if (sumG === 0) return [];
    if (protG > 0) {
      items.push({ name: 'Protein', grams: protG, pct: Math.round((protG / sumG) * 100), color: '#587255' });
    }
    if (carbsG > 0) {
      items.push({ name: 'Carbs', grams: carbsG, pct: Math.round((carbsG / sumG) * 100), color: '#789575' });
    }
    if (fatG > 0) {
      items.push({ name: 'Fat', grams: fatG, pct: Math.round((fatG / sumG) * 100), color: '#C6CCB6' });
    }
    return items;
  }, [summary.avgProteinG, bodySelfData.carbsG, bodySelfData.fatG]);

  // Real data-driven AI Health Insights
  const aiInsights = React.useMemo(() => {
    const items: { id: string; icon: 'down' | 'up' | 'sleep'; text: string }[] = [];
    if (weightDelta !== null) {
      items.push({
        id: 'hi_w',
        icon: weightDelta <= 0 ? 'down' : 'up',
        text: `Your recorded weight ${weightDelta < 0 ? 'decreased' : 'increased'} by ${Math.abs(weightDelta)} kg over the selected period.`,
      });
    }
    if (summary.workoutSessions > 0) {
      items.push({
        id: 'hi_wk',
        icon: 'up',
        text: `You logged ${summary.workoutSessions} active workout session(s) (${summary.workoutFrequencyPerWeek ?? '—'}/week average).`,
      });
    }
    if (sleepDeltaMin !== null) {
      items.push({
        id: 'hi_slp',
        icon: 'sleep',
        text: `Average sleep duration is ${Math.abs(sleepDeltaMin)} minute(s) ${sleepDeltaMin >= 0 ? 'higher' : 'lower'} than the earlier half of this period.`,
      });
    } else if (summary.avgSleepHours !== null) {
      items.push({
        id: 'hi_slp_avg',
        icon: 'sleep',
        text: `Average sleep sits at ${formatHoursMinutes(summary.avgSleepHours)} against your ${settings.dailySleepTarget}h target.`,
      });
    }
    if (items.length === 0) {
      items.push({
        id: 'hi_empty',
        icon: 'up',
        text: 'Add or import health logs to generate evidence-backed insights.',
      });
    }
    return items.slice(0, 3);
  }, [weightDelta, summary, sleepDeltaMin, settings.dailySleepTarget]);

  const tooltipStyle: React.CSSProperties = {
    backgroundColor: isLight ? '#FFFFFF' : '#171B17',
    border: `1px solid ${isLight ? '#E5E9E1' : '#303830'}`,
    borderRadius: 10,
    color: isLight ? '#252A25' : '#F1F3ED',
    fontSize: 12,
  };

  const gridStroke = isLight ? '#ECEFE8' : '#283028';
  const tickColor = isLight ? '#747A73' : '#929B91';

  return (
    <div
      className={cn(
        'space-y-5 transition-colors duration-200',
        isLight ? 'health-theme-light' : 'health-theme-dark'
      )}
    >
      {/* ---------------- HEADER ---------------- */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-[28px] sm:text-[31px] font-semibold tracking-tight text-[var(--h-text)] leading-tight">
            Health Intelligence
          </h1>
          <p className="mt-0.5 text-[13.5px] text-[var(--h-muted)]">
            Understand your health patterns and make informed decisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Range */}
          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#789575]" />
            <select
              aria-label="Select date range"
              value={period}
              onChange={(e) => setPeriod(e.target.value as DateRangeFilter['period'])}
              className="h-9.5 rounded-[10px] border border-[var(--h-border)] bg-[var(--h-card)] pl-8 pr-7 text-[13px] font-medium text-[var(--h-text)] focus:border-[#789575] focus:outline-none cursor-pointer"
            >
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="ytd">Year to Date</option>
              <option value="all">All History</option>
            </select>
          </div>

          {/* Clinical View */}
          <select
            aria-label="Select view mode"
            value={clinicalView}
            onChange={(e) => setClinicalView(e.target.value as ClinicalView)}
            className="h-9.5 rounded-[10px] border border-[var(--h-border)] bg-[var(--h-card)] px-3 text-[13px] font-medium text-[var(--h-text)] focus:border-[#789575] focus:outline-none cursor-pointer"
          >
            <option value="clinical">Clinical View</option>
            <option value="wellness">Wellness View</option>
            <option value="fitness">Fitness View</option>
          </select>

          {/* Light / Dark Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch Health to ${isLight ? 'dark' : 'light'} mode`}
            className="morrow-press inline-flex h-9.5 items-center gap-1 rounded-full border border-[var(--h-border)] bg-[var(--h-card)] p-1 cursor-pointer"
          >
            <span
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full transition-colors',
                isLight ? 'bg-[#E5E8CE] text-[#252A25]' : 'text-[#929B91]'
              )}
            >
              <Sun className="h-3.5 w-3.5" />
            </span>
            <span
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full transition-colors',
                !isLight ? 'bg-[#789575] text-[#111411]' : 'text-[#747A73]'
              )}
            >
              <Moon className="h-3.5 w-3.5" />
            </span>
          </button>

          {/* Add Health Record */}
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="morrow-press inline-flex h-9.5 items-center gap-1.5 rounded-[10px] bg-[#789575] px-4 text-[13px] font-medium text-white hover:bg-[#698566] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Health Record
          </button>
        </div>
      </header>

      {/* ---------------- ROW 1: 6 HEALTH METRIC CARDS ---------------- */}
      <section aria-label="Key health metrics" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <SparkMetricCard
          icon={<Scale className="h-3.5 w-3.5 text-[#789575]" />}
          label="Current Weight"
          value={summary.latestWeightKg !== null ? `${summary.latestWeightKg}` : '—'}
          unit="kg"
          deltaText={
            weightDelta !== null
              ? `${weightDelta > 0 ? '+' : ''}${weightDelta} kg from start`
              : 'No trend yet'
          }
          positive={weightDelta !== null && weightDelta <= 0}
          chartData={sparkData}
          dataKey="weightKg"
          chartType="area"
        />
        <SparkMetricCard
          icon={<Flame className="h-3.5 w-3.5 text-[#789575]" />}
          label="Daily Calories"
          value={summary.avgCalories !== null ? summary.avgCalories.toLocaleString() : '—'}
          unit="kcal"
          deltaText={
            calDelta !== null
              ? `${calDelta >= 0 ? '+' : ''}${calDelta} kcal vs prior`
              : `Target ${settings.dailyCalorieTarget}`
          }
          positive={calDelta !== null && calDelta <= 0}
          chartData={sparkData}
          dataKey="calories"
          chartType="area"
        />
        <SparkMetricCard
          icon={<Utensils className="h-3.5 w-3.5 text-[#789575]" />}
          label="Protein Intake"
          value={summary.avgProteinG !== null ? `${summary.avgProteinG}` : '—'}
          unit="g"
          deltaText={
            proteinDelta !== null
              ? `${proteinDelta >= 0 ? '+' : ''}${proteinDelta} g vs prior`
              : `Target ${settings.dailyProteinTarget}g`
          }
          positive={proteinDelta !== null && proteinDelta >= 0}
          chartData={sparkData}
          dataKey="proteinG"
          chartType="area"
        />
        <SparkMetricCard
          icon={<Moon className="h-3.5 w-3.5 text-[#789575]" />}
          label="Sleep Duration"
          value={formatHoursMinutes(summary.avgSleepHours)}
          unit=""
          deltaText={
            sleepDeltaMin !== null
              ? `${sleepDeltaMin >= 0 ? '+' : ''}${sleepDeltaMin}m vs prior`
              : `Target ${settings.dailySleepTarget}h`
          }
          positive={sleepDeltaMin !== null && sleepDeltaMin >= 0}
          chartData={sparkData}
          dataKey="sleepHours"
          chartType="area"
        />
        <SparkMetricCard
          icon={<Dumbbell className="h-3.5 w-3.5 text-[#789575]" />}
          label="Workout Frequency"
          value={
            summary.workoutFrequencyPerWeek !== null
              ? `${summary.workoutFrequencyPerWeek} / 7`
              : `${summary.workoutSessions}`
          }
          unit="days"
          deltaText={`${summary.workoutSessions} total session(s)`}
          positive={summary.workoutSessions > 0}
          chartData={sparkData}
          dataKey="workoutMin"
          chartType="bar"
        />
        <SparkMetricCard
          icon={<Droplets className="h-3.5 w-3.5 text-[#789575]" />}
          label="Water Intake"
          value={summary.avgWaterLitres !== null ? `${summary.avgWaterLitres}` : '—'}
          unit="L"
          deltaText={
            waterDelta !== null
              ? `${waterDelta >= 0 ? '+' : ''}${waterDelta} L vs prior`
              : `Target ${settings.dailyWaterTarget} L`
          }
          positive={waterDelta !== null && waterDelta >= 0}
          chartData={sparkData}
          dataKey="waterLitres"
          chartType="bar"
        />
      </section>

      {/* ---------------- ROW 2: ASYMMETRIC CLINICAL GRID ---------------- */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* A. Interactive Body Intelligence (centralized selectedCategory drives BOTH cards!) */}
        <div className="lg:col-span-4">
          <BodyIntelligenceCard
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            viewModel={bodyViewModel}
            isLight={isLight}
            onOpenEditor={() => setBodyEditorOpen(true)}
          />
        </div>

        {/* Center Column: Dynamic Selected Category Panel + Body Composition */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* B. Dynamic Category Context Panel (metrics + trend chart + AI insight + action button) */}
          <BodyCategoryContextPanel
            viewModel={bodyViewModel}
            isLight={isLight}
            onAddRecord={() => setBodyEditorOpen(true)}
          />

          {/* C. Body Composition */}
          <div className="health-card flex flex-1 flex-col justify-between p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-[#789575]" />
                <h2 className="text-[15.5px] font-semibold text-[var(--h-text)]">
                  Body Composition
                </h2>
              </div>
              <span className="text-[11.5px] text-[var(--h-muted)]">
                {chronological.length} logged points
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {(
                [
                  ['weight', 'Weight'],
                  ['bodyFat', 'Body Fat'],
                  ['muscleMass', 'Muscle Mass'],
                ] as [BodyTab, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBodyTab(id)}
                  className={cn(
                    'morrow-press rounded-full px-3 py-1 text-[11.5px] font-medium cursor-pointer',
                    bodyTab === id
                      ? 'bg-[#789575] text-white'
                      : 'border border-[var(--h-border)] bg-[var(--h-surface-soft)] text-[var(--h-muted)] hover:text-[var(--h-text)]'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {bodyTab === 'weight' ? (
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="shrink-0 sm:w-[115px]">
                  <p className="text-[26px] font-semibold tracking-tight text-[var(--h-text)] tabular-nums">
                    {summary.latestWeightKg !== null ? summary.latestWeightKg : '—'}{' '}
                    <span className="text-[13px] font-normal text-[var(--h-muted)]">kg</span>
                  </p>
                  <p className="mt-1 text-[11.5px] font-medium text-[#789575] tabular-nums">
                    {weightDelta !== null
                      ? `${weightDelta > 0 ? '+' : ''}${weightDelta} kg period shift`
                      : 'Log weight to track'}
                  </p>
                </div>
                <div className="h-[115px] flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={sparkData} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10.5, fill: tickColor }} axisLine={false} tickLine={false} />
                      <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fontSize: 10.5, fill: tickColor }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Area
                        type="monotone"
                        dataKey="weightKg"
                        name="Weight (kg)"
                        stroke="#789575"
                        strokeWidth={2}
                        fill="#789575"
                        fillOpacity={isLight ? 0.16 : 0.25}
                        connectNulls
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-[10px] border border-dashed border-[var(--h-border)] bg-[var(--h-surface-soft)] px-4 py-6 text-center text-[12.5px] text-[var(--h-muted)]">
                No {bodyTab === 'bodyFat' ? 'body fat percentage' : 'muscle mass'} measurements recorded yet. MORROW displays only recorded source metrics.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Activity Intelligence + Sleep Intelligence */}
        <div className="flex flex-col gap-4 lg:col-span-3">
          {/* D. Activity Intelligence */}
          <div className="health-card flex flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#789575]" />
                  <h2 className="text-[15.5px] font-semibold text-[var(--h-text)]">
                    Activity Intelligence
                  </h2>
                </div>
                <span className="rounded-full bg-[#E5E8CE] px-2.5 py-0.5 text-[11px] font-medium text-[#252A25] tabular-nums">
                  Goal {summary.workoutConsistencyPct ?? 0}%
                </span>
              </div>

              <div className="mt-3">
                <p className="text-[26px] font-semibold tracking-tight text-[var(--h-text)] tabular-nums">
                  {totalWorkoutMinutes.toLocaleString()}{' '}
                  <span className="text-[13px] font-normal text-[var(--h-muted)]">
                    active min
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-3 h-[84px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sparkData} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                    dataKey="workoutMin"
                    name="Workout min"
                    fill="#789575"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={10}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <p className="mt-2 text-[11.5px] text-[var(--h-muted)]">
              {summary.workoutSessions} workout session(s) logged ({summary.workoutFrequencyPerWeek ?? 0}/wk average).
            </p>
          </div>

          {/* E. Sleep Intelligence */}
          <div className="health-card flex flex-1 flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Moon className="h-4 w-4 text-[#789575]" />
                  <h2 className="text-[15.5px] font-semibold text-[var(--h-text)]">
                    Sleep Intelligence
                  </h2>
                </div>
                <span className="rounded-full border border-[var(--h-border)] bg-[#E5E8CE]/75 px-2.5 py-0.5 text-[11px] font-medium text-[#252A25]">
                  {summary.avgSleepHours !== null && summary.avgSleepHours >= settings.dailySleepTarget
                    ? 'Consistent'
                    : 'Needs Attention'}
                </span>
              </div>

              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-[26px] font-semibold tracking-tight text-[var(--h-text)] tabular-nums">
                  {formatHoursMinutes(summary.avgSleepHours)}
                </span>
                <span className="text-[12px] text-[var(--h-muted)]">Average Sleep</span>
              </div>
            </div>

            <div className="mt-3 h-[96px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sparkData} margin={{ top: 4, right: 0, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 10]} tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                    dataKey="sleepHours"
                    name="Sleep (hrs)"
                    fill="#789575"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <p className="mt-2.5 rounded-[8px] border border-[var(--h-border)] bg-[var(--h-surface-soft)] p-2.5 text-[11.5px] leading-snug text-[var(--h-muted)]">
              Target: <strong className="text-[var(--h-text)]">{settings.dailySleepTarget} hrs/night</strong>. Deep/Light/REM stage breakdowns display only when wearable stage logs are imported.
            </p>
          </div>
        </div>
      </section>

      {/* ---------------- ROW 3: NUTRITION | AI INSIGHTS | HEALTH RECORDS ---------------- */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* F. Nutrition Overview */}
        <div className="health-card flex flex-col p-5 lg:col-span-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Utensils className="h-4 w-4 text-[#789575]" />
              <h2 className="text-[15.5px] font-semibold text-[var(--h-text)]">
                Nutrition Overview
              </h2>
            </div>
            <span className="text-[11.5px] text-[var(--h-muted)]">Daily avg</span>
          </div>

          {nutritionData.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[var(--h-muted)]">
              Log calories and protein to view nutrition balance.
            </p>
          ) : (
            <div className="flex flex-1 items-center gap-4">
              <div className="relative h-[145px] w-[145px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nutritionData}
                      dataKey="grams"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={66}
                      paddingAngle={2}
                      stroke={isLight ? '#FFFFFF' : '#1C221D'}
                      strokeWidth={2}
                    >
                      {nutritionData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[17px] font-semibold text-[var(--h-text)] tabular-nums">
                    {summary.avgCalories?.toLocaleString()}
                  </span>
                  <span className="text-[10.5px] text-[var(--h-muted)] tabular-nums">
                    / {settings.dailyCalorieTarget.toLocaleString()} kcal
                  </span>
                </div>
              </div>

              <div className="flex-1 space-y-2.5 text-[12.5px]">
                {nutritionData.map((n) => (
                  <div key={n.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[var(--h-text)]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: n.color }}
                      />
                      <span className="truncate">{n.name}</span>
                    </span>
                    <span className="font-semibold text-[var(--h-text)] tabular-nums">
                      {n.grams}g <span className="font-normal text-[var(--h-muted)]">({n.pct}%)</span>
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-[var(--h-border)] pt-2">
                  <span className="flex items-center gap-2 text-[var(--h-text)]">
                    <Droplets className="h-3.5 w-3.5 text-[#789575]" />
                    Water
                  </span>
                  <span className="font-semibold text-[var(--h-text)] tabular-nums">
                    {summary.avgWaterLitres ?? '—'} L
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* G. AI Health Insights */}
        <div className="health-card flex flex-col justify-between p-5 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#789575]" />
                <h2 className="text-[15.5px] font-semibold text-[var(--h-text)]">
                  AI Health Insights
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate?.('insights')}
                className="text-[12px] font-medium text-[#789575] hover:underline cursor-pointer"
              >
                View All
              </button>
            </div>

            <div className="space-y-2.5">
              {aiInsights.map((ins) => (
                <button
                  key={ins.id}
                  type="button"
                  onClick={() => onNavigate?.('insights')}
                  className="morrow-press flex w-full items-center justify-between gap-3 rounded-[12px] border border-[var(--h-border)] bg-[var(--h-surface-soft)] p-3 text-left hover:border-[#789575]/60 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E5E8CE]/80 text-[#252A25]">
                      {ins.icon === 'down' ? (
                        <ArrowDown className="h-3.5 w-3.5" />
                      ) : ins.icon === 'sleep' ? (
                        <Moon className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowUp className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span className="text-[12.5px] font-medium text-[var(--h-text)] leading-snug">
                      {ins.text}
                    </span>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--h-muted)]" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* H. Health Records (Document Organizer) */}
        <div className="health-card flex flex-col justify-between p-5 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#789575]" />
                <h2 className="text-[15.5px] font-semibold text-[var(--h-text)]">
                  Health Records
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="morrow-press inline-flex h-7.5 items-center gap-1 rounded-[8px] border border-[var(--h-border)] bg-[#E5E8CE]/75 px-2.5 text-[12px] font-medium text-[#252A25] hover:bg-[#E5E8CE] cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.csv"
                  onChange={handleUploadDoc}
                  className="sr-only"
                />
              </div>
            </div>

            {documents.length === 0 ? (
              <p className="py-8 text-center text-[12.5px] text-[var(--h-muted)]">
                No medical reports uploaded yet. Upload PDFs, lab results, or summaries to organize them locally.
              </p>
            ) : (
              <div className="space-y-2">
                {documents.slice(0, 4).map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--h-border)] bg-[var(--h-surface-soft)] px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[var(--h-border)] bg-[var(--h-card)] text-[#789575]">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[var(--h-text)]">
                          {doc.name}
                        </p>
                        <p className="text-[11px] text-[var(--h-muted)] tabular-nums">
                          {doc.fileType} • {doc.sizeLabel} • {formatDisplayDate(doc.date)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc(doc.id)}
                      aria-label={`Remove ${doc.name}`}
                      className="rounded-[6px] p-1.5 text-[var(--h-muted)] hover:bg-[var(--h-card)] hover:text-[var(--h-text)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[var(--h-border)] pt-3">
            <button
              type="button"
              onClick={() => setCsvOpen(true)}
              className="text-[12px] font-medium text-[#789575] hover:underline cursor-pointer"
            >
              Import Health CSV
            </button>
            <button
              type="button"
              onClick={() => downloadCSVTemplate('health')}
              className="inline-flex items-center gap-1 text-[12px] text-[var(--h-muted)] hover:text-[var(--h-text)] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Template
            </button>
          </div>
        </div>
      </section>

      {/* ---------------- MY HEALTH RECORDS – AI MEDICAL REPORT ANALYSIS ---------------- */}
      <HealthRecordsSection isLight={isLight} />

      {/* ---------------- LOGGED ENTRIES TABLE (COLLAPSIBLE / FULL CRUD) ---------------- */}
      <section className="health-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[15.5px] font-semibold text-[var(--h-text)]">
              Daily Health Log Entries ({filteredRecords.length})
            </h2>
            <p className="text-[12px] text-[var(--h-muted)]">
              Edit, delete, or review every underlying record powering the charts above.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowLogTable((prev) => !prev)}
            className="morrow-press rounded-[8px] border border-[var(--h-border)] bg-[var(--h-surface-soft)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--h-text)] hover:border-[#789575] cursor-pointer"
          >
            {showLogTable ? 'Hide Logs' : 'Manage Logs'}
          </button>
        </div>

        {showLogTable && (
          <div className="mt-4 overflow-x-auto rounded-[10px] border border-[var(--h-border)]">
            <table className="w-full text-left text-[12.5px]">
              <thead className="border-b border-[var(--h-border)] bg-[var(--h-surface-soft)] text-[11.5px] text-[var(--h-muted)]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Date</th>
                  <th className="px-3.5 py-2.5 font-medium">Weight</th>
                  <th className="px-3.5 py-2.5 font-medium">Calories</th>
                  <th className="px-3.5 py-2.5 font-medium">Protein</th>
                  <th className="px-3.5 py-2.5 font-medium">Workout</th>
                  <th className="px-3.5 py-2.5 font-medium">Sleep</th>
                  <th className="px-3.5 py-2.5 font-medium">Water</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--h-border)]">
                {[...filteredRecords]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice((logPage - 1) * LOG_PAGE_SIZE, logPage * LOG_PAGE_SIZE)
                  .map((rec) => (
                    <tr key={rec.id} className="hover:bg-[var(--h-surface-soft)]/70">
                      <td className="px-3.5 py-2.5 text-[var(--h-muted)] tabular-nums">
                        {formatDisplayDate(rec.date)}
                      </td>
                      <td className="px-3.5 py-2.5 font-medium text-[var(--h-text)] tabular-nums">
                        {rec.weightKg !== null ? `${rec.weightKg} kg` : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-[var(--h-text)] tabular-nums">
                        {rec.calories !== null ? `${rec.calories} kcal` : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-[var(--h-text)] tabular-nums">
                        {rec.proteinG !== null ? `${rec.proteinG} g` : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-[var(--h-text)]">
                        {rec.workoutType || '—'}
                        {rec.workoutDurationMin ? ` • ${rec.workoutDurationMin}m` : ''}
                      </td>
                      <td className="px-3.5 py-2.5 text-[var(--h-text)] tabular-nums">
                        {rec.sleepHours !== null ? `${rec.sleepHours}h` : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-[var(--h-text)] tabular-nums">
                        {rec.waterLitres !== null ? `${rec.waterLitres} L` : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(rec);
                              setModalOpen(true);
                            }}
                            aria-label={`Edit health log for ${rec.date}`}
                            className="rounded-[6px] p-1.5 text-[var(--h-muted)] hover:bg-[var(--h-surface)] hover:text-[var(--h-text)] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRecord(rec.id)}
                            aria-label={`Delete health log for ${rec.date}`}
                            className="rounded-[6px] p-1.5 text-[var(--h-muted)] hover:bg-[var(--h-surface)] hover:text-[var(--h-text)] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {filteredRecords.length > LOG_PAGE_SIZE && (
              <div className="flex items-center justify-between border-t border-[var(--h-border)] bg-[var(--h-surface-soft)] px-3.5 py-2 text-[12px] text-[var(--h-muted)]">
                <span className="tabular-nums">
                  Page {logPage} of {Math.ceil(filteredRecords.length / LOG_PAGE_SIZE)} ({filteredRecords.length} records)
                </span>
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={logPage <= 1}
                    onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                    className="rounded-[6px] border border-[var(--h-border)] bg-[var(--h-card)] px-2.5 py-1 text-[11.5px] text-[var(--h-text)] disabled:opacity-40 cursor-pointer"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={logPage >= Math.ceil(filteredRecords.length / LOG_PAGE_SIZE)}
                    onClick={() => setLogPage((p) => Math.min(Math.ceil(filteredRecords.length / LOG_PAGE_SIZE), p + 1))}
                    className="rounded-[6px] border border-[var(--h-border)] bg-[var(--h-card)] px-2.5 py-1 text-[11.5px] text-[var(--h-text)] disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <BodyCategoryEditorModal
        open={bodyEditorOpen}
        onClose={() => setBodyEditorOpen(false)}
        category={selectedCategory}
        selfData={bodySelfData}
        onSaveSelfData={handleSaveBodySelfData}
        onOpenDailyHealthModal={() => {
          setEditing(null);
          setModalOpen(true);
        }}
      />

      <HealthFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initial={editing}
        onSave={(rec) => {
          if (editing) onUpdateRecord(rec);
          else onAddRecord(rec);
          setModalOpen(false);
        }}
      />

      <CSVImportModal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        mode="health"
        existingHealthRecords={healthRecords}
        onImportHealthRecords={onImportRecords}
      />
    </div>
  );
}

function SparkMetricCard({
  icon,
  label,
  value,
  unit,
  deltaText,
  positive,
  chartData,
  dataKey,
  chartType,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit: string;
  deltaText: string;
  positive: boolean;
  chartData: Record<string, unknown>[];
  dataKey: string;
  chartType: 'area' | 'bar';
}) {
  return (
    <div className="health-card flex flex-col justify-between p-4">
      <div>
        <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--h-muted)]">
          {icon}
          <span className="truncate">{label}</span>
        </div>
        <p className="mt-2 text-[22px] font-semibold tracking-tight text-[var(--h-text)] tabular-nums leading-none">
          {value}{' '}
          {unit && (
            <span className="text-[12px] font-normal text-[var(--h-muted)]">{unit}</span>
          )}
        </p>
        <p
          className={cn(
            'mt-1.5 truncate text-[11px] font-medium tabular-nums',
            positive ? 'text-[#587255]' : 'text-[var(--h-muted)]'
          )}
        >
          {deltaText}
        </p>
      </div>

      <div className="mt-3 h-[34px] w-full">
        {chartData.length > 1 && (
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'bar' ? (
              <BarChart data={chartData} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                <Bar dataKey={dataKey} fill="#789575" radius={[2, 2, 0, 0]} maxBarSize={8} />
              </BarChart>
            ) : (
              <AreaChart data={chartData} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                <Area
                  type="monotone"
                  dataKey={dataKey}
                  stroke="#789575"
                  strokeWidth={1.75}
                  fill="#E5E8CE"
                  fillOpacity={0.55}
                  connectNulls
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

function HealthFormModal({
  open,
  onClose,
  initial,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  initial: HealthRecord | null;
  onSave: (rec: HealthRecord) => void;
}) {
  const [date, setDate] = React.useState(getTodayISO());
  const [weightKg, setWeightKg] = React.useState('');
  const [calories, setCalories] = React.useState('');
  const [proteinG, setProteinG] = React.useState('');
  const [workoutType, setWorkoutType] = React.useState('Strength');
  const [workoutDurationMin, setWorkoutDurationMin] = React.useState('');
  const [sleepHours, setSleepHours] = React.useState('');
  const [waterLitres, setWaterLitres] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (open) {
      setError('');
      if (initial) {
        setDate(initial.date);
        setWeightKg(initial.weightKg !== null ? String(initial.weightKg) : '');
        setCalories(initial.calories !== null ? String(initial.calories) : '');
        setProteinG(initial.proteinG !== null ? String(initial.proteinG) : '');
        setWorkoutType(initial.workoutType || 'Strength');
        setWorkoutDurationMin(
          initial.workoutDurationMin !== null ? String(initial.workoutDurationMin) : ''
        );
        setSleepHours(initial.sleepHours !== null ? String(initial.sleepHours) : '');
        setWaterLitres(initial.waterLitres !== null ? String(initial.waterLitres) : '');
        setNotes(initial.notes || '');
      } else {
        setDate(getTodayISO());
        setWeightKg('');
        setCalories('');
        setProteinG('');
        setWorkoutType('Strength');
        setWorkoutDurationMin('45');
        setSleepHours('7.5');
        setWaterLitres('2.8');
        setNotes('');
      }
    }
  }, [open, initial]);

  const toNumOrNull = (val: string) => {
    if (!val.trim()) return null;
    const n = Number(val);
    return Number.isNaN(n) ? null : Number(n.toFixed(2));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return setError('Please select a date.');

    const w = toNumOrNull(weightKg);
    const cal = toNumOrNull(calories);
    const prot = toNumOrNull(proteinG);
    const dur = toNumOrNull(workoutDurationMin);
    const slp = toNumOrNull(sleepHours);
    const wat = toNumOrNull(waterLitres);

    if (w === null && cal === null && prot === null && dur === null && slp === null && wat === null) {
      return setError('Enter at least one health measurement.');
    }

    onSave({
      id: initial?.id || generateId('hr'),
      date,
      weightKg: w,
      calories: cal,
      proteinG: prot,
      workoutType,
      workoutDurationMin: workoutType === 'Rest' ? 0 : dur,
      sleepHours: slp,
      waterLitres: wat,
      notes: sanitizeText(notes, 160) || undefined,
      source: initial?.source === 'csv' ? 'csv' : 'manual',
      sourceRef: initial?.sourceRef,
      createdAt: initial?.createdAt || new Date().toISOString(),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit Health Record' : 'Add Health Record'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="h-date">Date</Label>
            <Input
              id="h-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="h-weight">Weight (kg)</Label>
            <Input
              id="h-weight"
              type="number"
              step="0.1"
              min="20"
              max="350"
              placeholder="73.2"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="h-cal">Calories (kcal)</Label>
            <Input
              id="h-cal"
              type="number"
              min="0"
              max="12000"
              placeholder="2200"
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="h-prot">Protein (g)</Label>
            <Input
              id="h-prot"
              type="number"
              min="0"
              max="600"
              placeholder="140"
              value={proteinG}
              onChange={(e) => setProteinG(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="h-wtype">Workout Type</Label>
            <Select
              id="h-wtype"
              value={workoutType}
              onChange={(e) => setWorkoutType(e.target.value)}
            >
              {WORKOUT_TYPES.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="h-wdur">Workout Duration (min)</Label>
            <Input
              id="h-wdur"
              type="number"
              min="0"
              max="600"
              value={workoutType === 'Rest' ? '0' : workoutDurationMin}
              disabled={workoutType === 'Rest'}
              onChange={(e) => setWorkoutDurationMin(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="h-sleep">Sleep Duration (hours)</Label>
            <Input
              id="h-sleep"
              type="number"
              step="0.1"
              min="0"
              max="24"
              placeholder="7.5"
              value={sleepHours}
              onChange={(e) => setSleepHours(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="h-water">Water Intake (litres)</Label>
            <Input
              id="h-water"
              type="number"
              step="0.1"
              min="0"
              max="20"
              placeholder="2.8"
              value={waterLitres}
              onChange={(e) => setWaterLitres(e.target.value)}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="h-notes">Notes (optional)</Label>
          <Input
            id="h-notes"
            placeholder="Energy levels, session notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {error && <p className="text-[12px] font-medium text-[#E5E8CE]">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{initial ? 'Save Changes' : 'Save Record'}</Button>
        </div>
      </form>
    </Modal>
  );
}
