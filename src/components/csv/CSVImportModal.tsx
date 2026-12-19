import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import {
  Badge,
  Button,
  Label,
  Modal,
  Select,
} from '@/components/ui/primitives';
import {
  FINANCE_CSV_TEMPLATE,
  HEALTH_CSV_TEMPLATE,
} from '@/services/storage';
import type { HealthRecord, Transaction } from '@/types/domain';
import {
  autoDetectFinanceMapping,
  autoDetectHealthMapping,
  parseCSVString,
  validateFinanceCSVRows,
  validateHealthCSVRows,
  type FinanceColumnMapping,
  type HealthColumnMapping,
  type ParsedCSVData,
} from '@/utils/csv';

interface CSVImportModalProps {
  open: boolean;
  onClose: () => void;
  mode: 'finance' | 'health';
  existingTransactions?: Transaction[];
  existingHealthRecords?: HealthRecord[];
  onImportTransactions?: (records: Transaction[]) => void;
  onImportHealthRecords?: (records: HealthRecord[]) => void;
}

export function downloadCSVTemplate(mode: 'finance' | 'health') {
  const content = mode === 'finance' ? FINANCE_CSV_TEMPLATE : HEALTH_CSV_TEMPLATE;
  const filename =
    mode === 'finance' ? 'morrow_finance_template.csv' : 'morrow_health_template.csv';
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function CSVImportModal({
  open,
  onClose,
  mode,
  existingTransactions = [],
  existingHealthRecords = [],
  onImportTransactions,
  onImportHealthRecords,
}: CSVImportModalProps) {
  const [parsed, setParsed] = React.useState<ParsedCSVData | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [skipDuplicates, setSkipDuplicates] = React.useState(true);
  const [importSummary, setImportSummary] = React.useState<{
    imported: number;
    skippedOrFailed: number;
  } | null>(null);

  const [finMap, setFinMap] = React.useState<FinanceColumnMapping>({
    date: '',
    description: '',
    category: '',
    type: '',
    amount: '',
  });
  const [healthMap, setHealthMap] = React.useState<HealthColumnMapping>({
    date: '',
    weightKg: '',
    calories: '',
    proteinG: '',
    workoutType: '',
    workoutDurationMin: '',
    sleepHours: '',
    waterLitres: '',
    notes: '',
  });

  React.useEffect(() => {
    if (!open) {
      setParsed(null);
      setFileError(null);
      setImportSummary(null);
    }
  }, [open]);

  const loadCSVText = (text: string, name: string) => {
    setFileError(null);
    setImportSummary(null);
    const data = parseCSVString(text, name);
    if (data.headers.length === 0 || data.rows.length === 0) {
      setFileError('Could not detect headers or data rows in this CSV file.');
      setParsed(null);
      return;
    }
    setParsed(data);
    if (mode === 'finance') {
      setFinMap(autoDetectFinanceMapping(data.headers));
    } else {
      setHealthMap(autoDetectHealthMapping(data.headers));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setFileError('Please select a valid .csv file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFileError('CSV file size exceeds the 5 MB safety limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      loadCSVText(String(reader.result || ''), file.name);
    };
    reader.onerror = () => {
      setFileError('Unable to read the selected file.');
    };
    reader.readAsText(file);
  };

  const finValidation = React.useMemo(() => {
    if (!parsed || mode !== 'finance') return [];
    return validateFinanceCSVRows(parsed.rows, finMap, existingTransactions, parsed.fileName);
  }, [parsed, mode, finMap, existingTransactions]);

  const healthValidation = React.useMemo(() => {
    if (!parsed || mode !== 'health') return [];
    return validateHealthCSVRows(parsed.rows, healthMap, existingHealthRecords, parsed.fileName);
  }, [parsed, mode, healthMap, existingHealthRecords]);

  const validationRows = mode === 'finance' ? finValidation : healthValidation;
  const validCount = validationRows.filter((r) => r.status === 'valid').length;
  const duplicateCount = validationRows.filter((r) => r.status === 'duplicate').length;
  const skippedCount = validationRows.filter((r) => r.status === 'skipped').length;
  const invalidCount = validationRows.filter((r) => r.status === 'invalid').length;

  const readyToImportCount = skipDuplicates ? validCount : validCount + duplicateCount;

  const handleConfirmImport = () => {
    if (mode === 'finance' && onImportTransactions) {
      const toImport = finValidation
        .filter((r) =>
          skipDuplicates ? r.status === 'valid' : r.status === 'valid' || r.status === 'duplicate'
        )
        .map((r) => r.parsed!)
        .filter(Boolean);
      onImportTransactions(toImport);
      setImportSummary({
        imported: toImport.length,
        skippedOrFailed: finValidation.length - toImport.length,
      });
    } else if (mode === 'health' && onImportHealthRecords) {
      const toImport = healthValidation
        .filter((r) =>
          skipDuplicates ? r.status === 'valid' : r.status === 'valid' || r.status === 'duplicate'
        )
        .map((r) => r.parsed!)
        .filter(Boolean);
      onImportHealthRecords(toImport);
      setImportSummary({
        imported: toImport.length,
        skippedOrFailed: healthValidation.length - toImport.length,
      });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'finance' ? 'Import Finance CSV' : 'Import Health CSV'}
      description="Map columns, review validation & duplicates, and confirm your import."
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Upload + Template row */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-dashed border-[#303830] bg-[#171B17] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#E5E8CE] text-[#789575]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[14px] font-medium text-[#F1F3ED]">
                {parsed ? parsed.fileName : 'Select a .csv file to preview'}
              </p>
              <p className="text-[12px] text-[#929B91]">
                Files are validated locally in your browser; contents are never executed.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => downloadCSVTemplate(mode)}
            >
              <Download className="h-3.5 w-3.5" />
              Template CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                loadCSVText(
                  mode === 'finance' ? FINANCE_CSV_TEMPLATE : HEALTH_CSV_TEMPLATE,
                  mode === 'finance' ? 'sample_finance.csv' : 'sample_health.csv'
                )
              }
            >
              Load Sample
            </Button>
            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] bg-[#789575] px-3 text-[13px] font-medium text-[#111411] hover:bg-[#88A685]">
              <Upload className="h-3.5 w-3.5" />
              Choose CSV
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {fileError && (
          <div className="flex items-center gap-2 rounded-[8px] border border-[#424E42] bg-[#171B17] p-3 text-[13px] text-[#F1F3ED]">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#929B91]" />
            <span>{fileError}</span>
          </div>
        )}

        {importSummary && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#789575]/40 bg-[#242C24] p-4">
            <div className="flex items-center gap-2.5 text-[14px] text-[#F1F3ED]">
              <CheckCircle2 className="h-5 w-5 text-[#789575]" />
              <span>
                Import complete: <strong>{importSummary.imported}</strong> record(s) imported
                {importSummary.skippedOrFailed > 0
                  ? `, ${importSummary.skippedOrFailed} skipped or invalid.`
                  : '.'}
              </span>
            </div>
            <Button size="sm" onClick={onClose}>
              Done
            </Button>
          </div>
        )}

        {/* Column Mapping */}
        {parsed && !importSummary && (
          <>
            <div>
              <h3 className="text-[14px] font-semibold text-[#F1F3ED]">
                1. Map CSV Columns
              </h3>
              <p className="text-[12px] text-[#929B91]">
                Verify which CSV column corresponds to each field.
              </p>

              {mode === 'finance' ? (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(
                    [
                      ['date', 'Date *'],
                      ['description', 'Description *'],
                      ['category', 'Category'],
                      ['type', 'Type (Income/Expense)'],
                      ['amount', 'Amount *'],
                    ] as [keyof FinanceColumnMapping, string][]
                  ).map(([field, label]) => (
                    <div key={field}>
                      <Label>{label}</Label>
                      <Select
                        value={finMap[field]}
                        onChange={(e) =>
                          setFinMap((prev) => ({ ...prev, [field]: e.target.value }))
                        }
                      >
                        <option value="">— Not mapped —</option>
                        {parsed.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </Select>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {(
                    [
                      ['date', 'Date *'],
                      ['weightKg', 'Weight (kg)'],
                      ['calories', 'Calories'],
                      ['proteinG', 'Protein (g)'],
                      ['workoutType', 'Workout Type'],
                      ['workoutDurationMin', 'Duration (min)'],
                      ['sleepHours', 'Sleep (hrs)'],
                      ['waterLitres', 'Water (litres)'],
                      ['notes', 'Notes'],
                    ] as [keyof HealthColumnMapping, string][]
                  ).map(([field, label]) => (
                    <div key={field}>
                      <Label>{label}</Label>
                      <Select
                        value={healthMap[field]}
                        onChange={(e) =>
                          setHealthMap((prev) => ({ ...prev, [field]: e.target.value }))
                        }
                      >
                        <option value="">— Not mapped —</option>
                        {parsed.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </Select>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Validation Counts & Duplicate Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#303830] bg-[#171B17] px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="sage">{validCount} valid</Badge>
                <Badge variant="pale">{duplicateCount} duplicate</Badge>
                {skippedCount > 0 && (
                  <Badge variant="neutral">{skippedCount} skipped</Badge>
                )}
                <Badge variant="outline">{invalidCount} invalid</Badge>
              </div>
              <label className="flex items-center gap-2 text-[13px] text-[#F1F3ED] cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="h-4 w-4 accent-[#789575]"
                />
                Skip detected duplicates
              </label>
            </div>

            {mode === 'finance' && !finMap.category && (
              <p className="text-[12px] text-[#929B91]">
                No <strong>Category</strong> column mapped — transactions will be automatically categorized from merchant names (e.g. Groceries, Food &amp; Dining, Transport, Fitness &amp; Health).
              </p>
            )}

            {/* Preview Table */}
            <div>
              <h3 className="mb-2 text-[14px] font-semibold text-[#F1F3ED]">
                2. Import Preview ({validationRows.length} rows
                {validationRows.length > 50 ? ' — showing first 50' : ''})
              </h3>
              <div className="max-h-64 overflow-auto rounded-[12px] border border-[#303830]">
                <table className="w-full text-left text-[12px]">
                  <thead className="sticky top-0 bg-[#171B17] text-[#929B91] border-b border-[#303830]">
                    <tr>
                      <th className="px-3 py-2 font-medium">Row</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 font-medium">Preview</th>
                      <th className="px-3 py-2 font-medium">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EBE5] bg-[#1C221D]">
                    {validationRows.slice(0, 50).map((row) => (
                      <tr key={row.rowIndex}>
                        <td className="px-3 py-2 text-[#929B91]">#{row.rowIndex}</td>
                        <td className="px-3 py-2">
                          <Badge
                            variant={
                              row.status === 'valid'
                                ? 'sage'
                                : row.status === 'duplicate'
                                  ? 'pale'
                                  : 'outline'
                            }
                          >
                            {row.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-[#F1F3ED]">
                          {row.parsed && 'description' in row.parsed
                            ? `${row.parsed.date} • ${row.parsed.description} • ${row.parsed.type} (${row.parsed.amount})`
                            : row.parsed && 'workoutType' in row.parsed
                              ? `${row.parsed.date} • ${row.parsed.weightKg ?? '—'}kg • ${row.parsed.calories ?? '—'}kcal • ${row.parsed.workoutType}`
                              : Object.values(row.raw).slice(0, 3).join(' • ')}
                        </td>
                        <td className="px-3 py-2 text-[#929B91]">
                          {row.errors.length > 0 ? row.errors.join('; ') : 'Ready'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button
                disabled={readyToImportCount === 0}
                onClick={handleConfirmImport}
              >
                Import {readyToImportCount} record(s)
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
