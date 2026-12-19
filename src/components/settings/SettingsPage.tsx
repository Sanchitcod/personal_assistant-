import React from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { downloadCSVTemplate } from '@/components/csv/CSVImportModal';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
} from '@/components/ui/primitives';
import { sanitizeText } from '@/lib/utils';
import type { AppDataset, CurrencyCode, UserSettings } from '@/types/domain';

interface SettingsPageProps {
  dataset: AppDataset;
  aiMode: string;
  onUpdateSettings: (next: UserSettings) => void;
  onResetDemoData: () => void;
  onClearAllData: () => void;
}

export function SettingsPage({
  dataset,
  aiMode,
  onUpdateSettings,
  onResetDemoData,
  onClearAllData,
}: SettingsPageProps) {
  const [form, setForm] = React.useState<UserSettings>(dataset.settings);
  const [savedNotice, setSavedNotice] = React.useState(false);

  React.useEffect(() => {
    setForm(dataset.settings);
  }, [dataset.settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      ...form,
      displayName: sanitizeText(form.displayName, 40) || 'There',
      dailyCalorieTarget: Math.max(800, Number(form.dailyCalorieTarget) || 2200),
      dailyProteinTarget: Math.max(20, Number(form.dailyProteinTarget) || 120),
      weeklyWorkoutTarget: Math.max(1, Number(form.weeklyWorkoutTarget) || 4),
      dailySleepTarget: Math.max(4, Math.min(14, Number(form.dailySleepTarget) || 7.5)),
      dailyWaterTarget: Math.max(0.5, Math.min(10, Number(form.dailyWaterTarget) || 2.5)),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(dataset, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `morrow_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight text-[#F1F3ED]">
          Settings
        </h1>
        <p className="mt-1 text-[14px] text-[#9EA79D]">
          Customize personal targets, manage demo or real workspace data, and download CSV
          templates.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile & Targets */}
        <Card>
          <CardHeader>
            <CardTitle>Profile &amp; Daily Targets</CardTitle>
            <CardDescription>
              Used across Overview summaries, Health consistency rates, and AI comparisons.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="s-name">Display Name</Label>
                  <Input
                    id="s-name"
                    value={form.displayName}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, displayName: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="s-curr">Currency</Label>
                  <Select
                    id="s-curr"
                    value={form.currency}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        currency: e.target.value as CurrencyCode,
                      }))
                    }
                  >
                    <option value="USD">USD ($)</option>
                    <option value="INR">INR (₹)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="s-cal">Daily Calorie Target (kcal)</Label>
                  <Input
                    id="s-cal"
                    type="number"
                    value={form.dailyCalorieTarget}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        dailyCalorieTarget: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="s-prot">Daily Protein Target (g)</Label>
                  <Input
                    id="s-prot"
                    type="number"
                    value={form.dailyProteinTarget}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        dailyProteinTarget: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="s-wk">Workouts / week</Label>
                  <Input
                    id="s-wk"
                    type="number"
                    value={form.weeklyWorkoutTarget}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        weeklyWorkoutTarget: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="s-slp">Sleep (hrs)</Label>
                  <Input
                    id="s-slp"
                    type="number"
                    step="0.5"
                    value={form.dailySleepTarget}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        dailySleepTarget: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="s-wat">Water (L)</Label>
                  <Input
                    id="s-wat"
                    type="number"
                    step="0.1"
                    value={form.dailyWaterTarget}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        dailyWaterTarget: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                {savedNotice ? (
                  <span className="inline-flex items-center gap-1.5 text-[13px] text-[#789575]">
                    <CheckCircle2 className="h-4 w-4" />
                    Settings saved
                  </span>
                ) : (
                  <span />
                )}
                <Button type="submit">Save Preferences</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Data & Security */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Workspace Data Management</CardTitle>
              <CardDescription>
                Data persists locally via an isolated StorageAdapter layer.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-[12px] border border-[#303830] bg-[#171B17] p-3.5">
                <div className="flex items-center gap-3">
                  <Database className="h-4 w-4 text-[#789575]" />
                  <div>
                    <p className="text-[13px] font-medium text-[#F1F3ED]">
                      Current Workspace State
                    </p>
                    <p className="text-[12px] text-[#9EA79D]">
                      {dataset.transactions.length} transactions •{' '}
                      {dataset.healthRecords.length} health records
                    </p>
                  </div>
                </div>
                <Badge variant={dataset.settings.isDemoData ? 'sage' : 'pale'}>
                  {dataset.settings.isDemoData ? 'Demo Dataset' : 'Personal Data'}
                </Badge>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={handleExportBackup}>
                  <Download className="h-3.5 w-3.5" />
                  Export JSON Backup
                </Button>
                <Button variant="secondary" size="sm" onClick={onResetDemoData}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Load Demo Dataset
                </Button>
                <Button variant="danger" size="sm" onClick={onClearAllData}>
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear All Records
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>CSV Templates &amp; AI Configuration</CardTitle>
              <CardDescription>
                Download formatted CSV templates or check backend AI connectivity.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => downloadCSVTemplate('finance')}
                >
                  <Download className="h-3.5 w-3.5" />
                  Finance CSV Template
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => downloadCSVTemplate('health')}
                >
                  <Download className="h-3.5 w-3.5" />
                  Health CSV Template
                </Button>
              </div>

              <div className="rounded-[12px] border border-[#303830] bg-[#171B17] p-3.5 text-[12px] text-[#9EA79D]">
                <p className="font-semibold text-[#F1F3ED]">
                  Server AI Mode: {aiMode}
                </p>
                <p className="mt-1 leading-relaxed">
                  API keys are stored exclusively on the backend in <code>.env</code> (
                  <code>GEMINI_API_KEY</code> or <code>OPENAI_API_KEY</code>) and never
                  exposed to the browser. Only aggregated summaries and compact evidence IDs
                  are transmitted for AI synthesis.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
