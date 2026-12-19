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
  Activity,
  Download,
  Pencil,
  Plus,
  Trash2,
  Upload,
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
import { WORKOUT_TYPES } from '@/data/demoData';
import { formatDisplayDate, generateId, sanitizeText } from '@/lib/utils';
import type { AppDataset, HealthRecord } from '@/types/domain';
import {
  computeHealthSummary,
  computeMonthlyHealthSeries,
  getTodayISO,
} from '@/utils/analytics';

interface HealthPageProps {
  dataset: AppDataset;
  onAddRecord: (record: HealthRecord) => void;
  onUpdateRecord: (record: HealthRecord) => void;
  onDeleteRecord: (id: string) => void;
  onImportRecords: (records: HealthRecord[]) => void;
}

export function HealthPage({
  dataset,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  onImportRecords,
}: HealthPageProps) {
  const { healthRecords, settings } = dataset;

  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');
  const [workoutFilter, setWorkoutFilter] = React.useState('all');

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<HealthRecord | null>(null);
  const [csvOpen, setCsvOpen] = React.useState(false);

  const filteredRecords = React.useMemo(() => {
    return [...healthRecords]
      .filter((r) => {
        if (dateFrom && r.date < dateFrom) return false;
        if (dateTo && r.date > dateTo) return false;
        if (workoutFilter !== 'all' && r.workoutType !== workoutFilter) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [healthRecords, dateFrom, dateTo, workoutFilter]);

  const chronological = React.useMemo(
    () => [...filteredRecords].sort((a, b) => a.date.localeCompare(b.date)),
    [filteredRecords]
  );

  const summary = React.useMemo(
    () => computeHealthSummary(filteredRecords, settings),
    [filteredRecords, settings]
  );

  const monthlySeries = React.useMemo(
    () => computeMonthlyHealthSeries(filteredRecords),
    [filteredRecords]
  );

  const chartSeries = React.useMemo(
    () =>
      chronological.map((r) => ({
        date: r.date.slice(5),
        weightKg: r.weightKg,
        calories: r.calories,
        proteinG: r.proteinG,
        sleepHours: r.sleepHours,
        waterLitres: r.waterLitres,
      })),
    [chronological]
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-[#252A25]">
            Health
          </h1>
          <p className="mt-1 text-[14px] text-[#747A73]">
            Track body weight, nutrition, workouts, sleep, and hydration trends over time.
            Informational habit tracking only—not medical advice or diagnoses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => downloadCSVTemplate('health')}>
            <Download className="h-3.5 w-3.5" />
            Template
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setCsvOpen(true)}>
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Log Health Entry
          </Button>
        </div>
      </div>

      {/* Summary Tiles */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <HealthTile
          label="Latest Weight"
          value={summary.latestWeightKg !== null ? `${summary.latestWeightKg} kg` : '—'}
          sub={
            summary.weightDeltaKg !== null
              ? `${summary.weightDeltaKg > 0 ? '+' : ''}${summary.weightDeltaKg} kg shift`
              : 'No trend yet'
          }
        />
        <HealthTile
          label="Avg Calories"
          value={summary.avgCalories !== null ? `${summary.avgCalories}` : '—'}
          sub={`Target ${settings.dailyCalorieTarget} kcal`}
        />
        <HealthTile
          label="Avg Protein"
          value={summary.avgProteinG !== null ? `${summary.avgProteinG} g` : '—'}
          sub={
            summary.proteinTargetHitRatePct !== null
              ? `${summary.proteinTargetHitRatePct}% days at goal`
              : `Target ${settings.dailyProteinTarget}g`
          }
        />
        <HealthTile
          label="Workouts"
          value={`${summary.workoutSessions}`}
          sub={
            summary.workoutFrequencyPerWeek !== null
              ? `${summary.workoutFrequencyPerWeek}/wk avg`
              : 'Logged sessions'
          }
        />
        <HealthTile
          label="Avg Sleep"
          value={summary.avgSleepHours !== null ? `${summary.avgSleepHours} hrs` : '—'}
          sub={`Target ${settings.dailySleepTarget} hrs`}
        />
        <HealthTile
          label="Avg Hydration"
          value={summary.avgWaterLitres !== null ? `${summary.avgWaterLitres} L` : '—'}
          sub={`Target ${settings.dailyWaterTarget} L`}
        />
      </div>

      {/* Charts */}
      {filteredRecords.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Weight &amp; Sleep Progression</CardTitle>
              <CardDescription>Logged weight (kg) across recorded dates</CardDescription>
            </CardHeader>
            <CardContent className="h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartSeries} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EBE5" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#747A73' }} axisLine={false} tickLine={false} />
                  <YAxis
                    domain={['dataMin - 1', 'dataMax + 1']}
                    tick={{ fontSize: 11, fill: '#747A73' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E8EBE5', fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="weightKg"
                    name="Weight (kg)"
                    stroke="#789575"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#789575' }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Nutrition: Calories &amp; Protein</CardTitle>
              <CardDescription>Monthly average daily intake</CardDescription>
            </CardHeader>
            <CardContent className="h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EBE5" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#747A73' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#747A73' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E8EBE5', fontSize: 12 }} />
                  <Area
                    type="monotone"
                    dataKey="avgCalories"
                    name="Avg Calories (kcal)"
                    stroke="#789575"
                    fill="#E5E8CE"
                    fillOpacity={0.7}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Workout Volume</CardTitle>
              <CardDescription>Total active minutes per month</CardDescription>
            </CardHeader>
            <CardContent className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EBE5" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#747A73' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#747A73' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E8EBE5', fontSize: 12 }} />
                  <Bar dataKey="workoutMinutes" name="Workout Minutes" fill="#789575" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Protein &amp; Sleep Comparison</CardTitle>
              <CardDescription>Monthly average protein (g) and sleep (hrs)</CardDescription>
            </CardHeader>
            <CardContent className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EBE5" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#747A73' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#747A73' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E8EBE5', fontSize: 12 }} />
                  <Bar dataKey="avgProteinG" name="Avg Protein (g)" fill="#99B096" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Records Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Health Log History</CardTitle>
              <CardDescription>
                Showing {filteredRecords.length} of {healthRecords.length} record(s)
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Filter by workout type"
                value={workoutFilter}
                onChange={(e) => setWorkoutFilter(e.target.value)}
                className="w-[140px] text-[13px]"
              >
                <option value="all">All workouts</option>
                {WORKOUT_TYPES.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </Select>
              <Input
                type="date"
                aria-label="Filter health from date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-[138px] text-[13px]"
              />
              <Input
                type="date"
                aria-label="Filter health to date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-[138px] text-[13px]"
              />
              {(dateFrom || dateTo || workoutFilter !== 'all') && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDateFrom('');
                    setDateTo('');
                    setWorkoutFilter('all');
                  }}
                >
                  Reset
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {filteredRecords.length === 0 ? (
            <EmptyState
              icon={<Activity className="h-5 w-5" />}
              title="No health records found"
              description="Log your first health entry manually or import a Health CSV file."
              action={
                <Button
                  onClick={() => {
                    setEditing(null);
                    setModalOpen(true);
                  }}
                >
                  Log Health Entry
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-[12px] border border-[#E8EBE5]">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-[#F8F9F6] text-[12px] text-[#747A73] border-b border-[#E8EBE5]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Weight</th>
                    <th className="px-4 py-3 font-medium">Calories</th>
                    <th className="px-4 py-3 font-medium">Protein</th>
                    <th className="px-4 py-3 font-medium">Workout</th>
                    <th className="px-4 py-3 font-medium">Sleep</th>
                    <th className="px-4 py-3 font-medium">Water</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EBE5] bg-white">
                  {filteredRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-[#F8F9F6]/60">
                      <td className="whitespace-nowrap px-4 py-3 text-[#747A73]">
                        {formatDisplayDate(rec.date)}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#252A25]">
                        {rec.weightKg !== null ? `${rec.weightKg} kg` : '—'}
                      </td>
                      <td className="px-4 py-3 text-[#252A25]">
                        {rec.calories !== null ? `${rec.calories} kcal` : '—'}
                      </td>
                      <td className="px-4 py-3 text-[#252A25]">
                        {rec.proteinG !== null ? `${rec.proteinG} g` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={rec.workoutType === 'Rest' ? 'neutral' : 'pale'}>
                          {rec.workoutType || '—'}
                          {rec.workoutDurationMin ? ` • ${rec.workoutDurationMin}m` : ''}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-[#252A25]">
                        {rec.sleepHours !== null ? `${rec.sleepHours} h` : '—'}
                      </td>
                      <td className="px-4 py-3 text-[#252A25]">
                        {rec.waterLitres !== null ? `${rec.waterLitres} L` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(rec);
                              setModalOpen(true);
                            }}
                            aria-label={`Edit health log for ${rec.date}`}
                            className="rounded-[6px] p-1.5 text-[#747A73] hover:bg-[#E5E8CE]/60 hover:text-[#252A25] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRecord(rec.id)}
                            aria-label={`Delete health log for ${rec.date}`}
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

function HealthTile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card className="p-4">
      <p className="text-[12px] font-medium text-[#747A73]">{label}</p>
      <p className="mt-1.5 text-[20px] font-semibold tracking-tight text-[#252A25]">
        {value}
      </p>
      <p className="mt-0.5 text-[11px] text-[#747A73]">{sub}</p>
    </Card>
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
      title={initial ? 'Edit Health Entry' : 'Log Health Entry'}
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

        {error && <p className="text-[12px] font-medium text-[#252A25]">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{initial ? 'Save Changes' : 'Log Entry'}</Button>
        </div>
      </form>
    </Modal>
  );
}
