import Papa from 'papaparse';
import { generateId, sanitizeText } from '@/lib/utils';
import type { HealthRecord, Transaction, TransactionType } from '@/types/domain';

export interface ParsedCSVData {
  headers: string[];
  rows: Record<string, string>[];
  fileName: string;
}

export function parseCSVString(csvText: string, fileName = 'upload.csv'): ParsedCSVData {
  const normalizedText = csvText.replace(/^\uFEFF/, '').trim();
  const result = Papa.parse<Record<string, string>>(normalizedText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.replace(/^\uFEFF/, '').trim(),
  });

  const headers = result.meta.fields?.filter(Boolean) || [];
  const rows = (result.data || []).map((row) => {
    const clean: Record<string, string> = {};
    for (const key of headers) {
      clean[key] = typeof row[key] === 'string' ? row[key].trim() : String(row[key] ?? '').trim();
    }
    return clean;
  });

  return { headers, rows, fileName: sanitizeText(fileName, 80) };
}

export function normalizeDateString(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T00:00:00`);
    return Number.isNaN(d.getTime()) ? null : trimmed;
  }

  // DD/MM/YYYY or MM/DD/YYYY or YYYY/MM/DD
  if (/^\d{4}\/\d{2}\/\d{2}$/.test(trimmed)) {
    const iso = trimmed.replace(/\//g, '-');
    const d = new Date(`${iso}T00:00:00`);
    return Number.isNaN(d.getTime()) ? null : iso;
  }

  const slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (slashMatch) {
    const p1 = Number(slashMatch[1]);
    const p2 = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);
    // Heuristic: if p1 > 12, treat as DD/MM/YYYY; else MM/DD/YYYY
    const month = p1 > 12 ? p2 : p1;
    const day = p1 > 12 ? p1 : p2;
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const d = new Date(`${iso}T00:00:00`);
    return Number.isNaN(d.getTime()) ? null : iso;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function parsePositiveNumber(raw: string): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[$,€£₹,\s]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (Number.isNaN(num) || !Number.isFinite(num)) return null;
  return num;
}

/* -------------------------- Finance CSV Mapping -------------------------- */
export interface FinanceColumnMapping {
  date: string;
  description: string;
  category: string;
  type: string;
  amount: string;
}

export interface FinanceRowValidation {
  rowIndex: number;
  raw: Record<string, string>;
  status: 'valid' | 'invalid' | 'duplicate' | 'skipped';
  errors: string[];
  parsed?: Transaction;
}

export function autoDetectFinanceMapping(headers: string[]): FinanceColumnMapping {
  const find = (patterns: RegExp[]) =>
    headers.find((h) => patterns.some((p) => p.test(h.toLowerCase()))) || '';
  return {
    date: find([/^date$/, /transaction.?date/, /posted/, /day/]),
    description: find([
      /desc/,
      /counterparty/,
      /merchant/,
      /payee/,
      /recipient/,
      /sender/,
      /beneficiary/,
      /party/,
      /memo/,
      /title/,
      /note/,
      /particular/,
      /narration/,
    ]),
    category: find([/cat/, /group/, /tag/]),
    type: find([/type/, /direction/, /credit.?debit/, /kind/]),
    amount: find([/amount/, /value/, /sum/, /price/, /total/, /inr/, /usd/]),
  };
}

export function inferTransactionCategory(
  description: string,
  type: TransactionType
): string {
  const d = description.toLowerCase();
  if (type === 'income') {
    if (/salary|payroll|stipend/.test(d)) return 'Salary';
    if (/dividend|interest|mutual|index|stock/.test(d)) return 'Investments';
    if (/refund|cashback|reversal|rental/.test(d)) return 'Other';
    return 'Other';
  }

  // Groceries & Daily Needs
  if (
    /kirana|dmart|kmart|blinkit|instamart|zepto|dairy|doodh|daily needs|provision|super ?mart|grocery|groceries|egg|chicken|vegetable|mart/.test(
      d
    )
  ) {
    return 'Groceries';
  }
  // Food & Dining
  if (
    /cafe|coffee|hotel|restaurant|dhaba|pizza|domino|burger|zomato|swiggy|momo|chai|chaay|nasta|nashta|sweet|bikaner|ice ?cream|thali|waffle|tiffin|food|bistro|bakery|panda|kulche|gupchup|pan /.test(
      d
    )
  ) {
    return 'Food & Dining';
  }
  // Transport & Fuel
  if (
    /fuel|petrol|diesel|irctc|railway|redbus|train|metro|uber|ola|rapido|bike rental|highway|transit|service station|bus/.test(
      d
    )
  ) {
    return 'Transport';
  }
  // Fitness & Health
  if (
    /medicine|medicose|medical|pharmacy|healthcare|health|clinic|hospital|aiims|gym|protein|fitness|creatine|doctor/.test(
      d
    )
  ) {
    return 'Fitness & Health';
  }
  // Entertainment
  if (/bookmyshow|movie|cinema|concert|ticket|district movies|netflix|spotify/.test(d)) {
    return 'Entertainment';
  }
  // Education
  if (/university|college|school|book depot|course|workshop|tuition|graphy|exam|fee/.test(d)) {
    return 'Education';
  }
  // Utilities & Telecom
  if (/prepaid|recharge|airtel|jio|vi |networking|broadband|electric|wifi|water|rent|bill/.test(d)) {
    return 'Utilities';
  }
  // Subscriptions
  if (/autope|subscription|autopay|cloud|membership/.test(d)) {
    return 'Subscriptions';
  }
  return 'Other';
}

const INCOME_TYPES = new Set([
  'income',
  'credit',
  'cr',
  'deposit',
  'received',
  'receive',
  'incoming',
  'refund',
  'cashback',
  '+',
]);

const EXPENSE_TYPES = new Set([
  'expense',
  'debit',
  'dr',
  'withdrawal',
  'spend',
  'sent',
  'send',
  'paid',
  'pay',
  'payment',
  'outgoing',
  'purchase',
  '-',
]);

const SELF_TRANSFER_TYPES = new Set([
  'self transfer',
  'self-transfer',
  'self',
  'transfer to self',
  'internal transfer',
  'account transfer',
]);

export function validateFinanceCSVRows(
  rows: Record<string, string>[],
  mapping: FinanceColumnMapping,
  existingTransactions: Transaction[],
  fileName: string
): FinanceRowValidation[] {
  const existingKeys = new Set(
    existingTransactions.map(
      (t) => `${t.date}|${t.description.toLowerCase()}|${t.type}|${t.amount.toFixed(2)}`
    )
  );
  const seenInFile = new Set<string>();

  return rows.map((raw, idx) => {
    const errors: string[] = [];
    const dateStr = normalizeDateString(raw[mapping.date] ?? '');
    if (!dateStr) errors.push('Invalid or missing date');

    const desc = sanitizeText(raw[mapping.description] ?? '', 120);
    if (!desc) errors.push('Missing description');

    const rawAmount = parsePositiveNumber(raw[mapping.amount] ?? '');
    let inferredType: TransactionType | null = null;
    const typeVal = (raw[mapping.type] ?? '').toLowerCase().trim();

    if (SELF_TRANSFER_TYPES.has(typeVal)) {
      return {
        rowIndex: idx + 1,
        raw,
        status: 'skipped',
        errors: [`"${raw[mapping.type]}" skipped (internal transfer between own accounts)`],
      };
    }

    if (INCOME_TYPES.has(typeVal)) {
      inferredType = 'income';
    } else if (EXPENSE_TYPES.has(typeVal)) {
      inferredType = 'expense';
    } else if (!mapping.type && rawAmount !== null) {
      inferredType = rawAmount >= 0 ? 'income' : 'expense';
    } else if (typeVal) {
      errors.push(`Unrecognized type "${typeVal}" (use income/received or expense/sent)`);
    } else {
      errors.push('Missing transaction type');
    }

    if (rawAmount === null || rawAmount === 0) {
      errors.push('Invalid or zero amount');
    }

    if (errors.length > 0 || !dateStr || !inferredType || rawAmount === null) {
      return { rowIndex: idx + 1, raw, status: 'invalid', errors };
    }

    const mappedCategory = sanitizeText(raw[mapping.category] ?? '', 50);
    const category =
      mappedCategory || inferTransactionCategory(desc, inferredType);

    const amount = Number(Math.abs(rawAmount).toFixed(2));
    // Include Time or UPI Transaction ID if present in CSV to avoid false duplicates on same-day identical payments
    const timeOrId =
      raw['UPI_Transaction_ID'] ||
      raw['Transaction_ID'] ||
      raw['Reference'] ||
      raw['Time'] ||
      '';
    const dedupKey = timeOrId
      ? `${dateStr}|${desc.toLowerCase()}|${inferredType}|${amount.toFixed(2)}|${timeOrId}`
      : `${dateStr}|${desc.toLowerCase()}|${inferredType}|${amount.toFixed(2)}`;
    const isDuplicate =
      existingKeys.has(`${dateStr}|${desc.toLowerCase()}|${inferredType}|${amount.toFixed(2)}`) ||
      seenInFile.has(dedupKey);
    seenInFile.add(dedupKey);

    const parsed: Transaction = {
      id: generateId('tx'),
      date: dateStr,
      description: desc,
      category,
      type: inferredType,
      amount,
      source: 'csv',
      sourceRef: `${fileName}#row-${idx + 1}`,
      createdAt: new Date().toISOString(),
    };

    return {
      rowIndex: idx + 1,
      raw,
      status: isDuplicate ? 'duplicate' : 'valid',
      errors: isDuplicate ? ['Potential duplicate of an existing or earlier row'] : [],
      parsed,
    };
  });
}

/* --------------------------- Health CSV Mapping -------------------------- */
export interface HealthColumnMapping {
  date: string;
  weightKg: string;
  calories: string;
  proteinG: string;
  workoutType: string;
  workoutDurationMin: string;
  sleepHours: string;
  waterLitres: string;
  notes: string;
}

export interface HealthRowValidation {
  rowIndex: number;
  raw: Record<string, string>;
  status: 'valid' | 'invalid' | 'duplicate';
  errors: string[];
  parsed?: HealthRecord;
}

export function autoDetectHealthMapping(headers: string[]): HealthColumnMapping {
  const find = (patterns: RegExp[]) =>
    headers.find((h) => patterns.some((p) => p.test(h.toLowerCase()))) || '';
  return {
    date: find([/^date$/, /day/, /logged/]),
    weightKg: find([/weight/, /mass/, /kg/]),
    calories: find([/cal/, /kcal/, /energy/]),
    proteinG: find([/protein/, /prot/]),
    workoutType: find([/workout.?type/, /activity/, /exercise/, /training/]),
    workoutDurationMin: find([/duration/, /minutes/, /min/, /workout.?time/]),
    sleepHours: find([/sleep/, /rest/]),
    waterLitres: find([/water/, /hydra/, /litre/, /liter/]),
    notes: find([/note/, /comment/, /memo/]),
  };
}

function parseOptionalMetric(
  raw: string | undefined,
  min: number,
  max: number,
  label: string,
  errors: string[]
): number | null {
  if (!raw || raw.trim() === '') return null;
  const num = Number(raw.replace(/[^0-9.-]/g, ''));
  if (Number.isNaN(num) || !Number.isFinite(num) || num < min || num > max) {
    errors.push(`${label} must be between ${min} and ${max}`);
    return null;
  }
  return Number(num.toFixed(2));
}

export function validateHealthCSVRows(
  rows: Record<string, string>[],
  mapping: HealthColumnMapping,
  existingRecords: HealthRecord[],
  fileName: string
): HealthRowValidation[] {
  const existingDates = new Set(existingRecords.map((r) => r.date));
  const seenDates = new Set<string>();

  return rows.map((raw, idx) => {
    const errors: string[] = [];
    const dateStr = normalizeDateString(raw[mapping.date] ?? '');
    if (!dateStr) errors.push('Invalid or missing date');

    const weightKg = parseOptionalMetric(
      mapping.weightKg ? raw[mapping.weightKg] : undefined,
      20,
      350,
      'Weight (kg)',
      errors
    );
    const calories = parseOptionalMetric(
      mapping.calories ? raw[mapping.calories] : undefined,
      0,
      12000,
      'Calories',
      errors
    );
    const proteinG = parseOptionalMetric(
      mapping.proteinG ? raw[mapping.proteinG] : undefined,
      0,
      600,
      'Protein (g)',
      errors
    );
    const workoutDurationMin = parseOptionalMetric(
      mapping.workoutDurationMin ? raw[mapping.workoutDurationMin] : undefined,
      0,
      600,
      'Workout duration',
      errors
    );
    const sleepHours = parseOptionalMetric(
      mapping.sleepHours ? raw[mapping.sleepHours] : undefined,
      0,
      24,
      'Sleep (hours)',
      errors
    );
    const waterLitres = parseOptionalMetric(
      mapping.waterLitres ? raw[mapping.waterLitres] : undefined,
      0,
      20,
      'Water (litres)',
      errors
    );

    const workoutType = sanitizeText(mapping.workoutType ? raw[mapping.workoutType] ?? '' : '', 40);
    const notes = sanitizeText(mapping.notes ? raw[mapping.notes] ?? '' : '', 160);

    const hasAnyMetric =
      weightKg !== null ||
      calories !== null ||
      proteinG !== null ||
      workoutDurationMin !== null ||
      sleepHours !== null ||
      waterLitres !== null ||
      Boolean(workoutType);

    if (!hasAnyMetric) {
      errors.push('Row contains no health metrics');
    }

    if (errors.length > 0 || !dateStr) {
      return { rowIndex: idx + 1, raw, status: 'invalid', errors };
    }

    const isDuplicate = existingDates.has(dateStr) || seenDates.has(dateStr);
    seenDates.add(dateStr);

    const parsed: HealthRecord = {
      id: generateId('hr'),
      date: dateStr,
      weightKg,
      calories,
      proteinG,
      workoutType: workoutType || (workoutDurationMin && workoutDurationMin > 0 ? 'Workout' : 'Rest'),
      workoutDurationMin,
      sleepHours,
      waterLitres,
      notes: notes || undefined,
      source: 'csv',
      sourceRef: `${fileName}#row-${idx + 1}`,
      createdAt: new Date().toISOString(),
    };

    return {
      rowIndex: idx + 1,
      raw,
      status: isDuplicate ? 'duplicate' : 'valid',
      errors: isDuplicate ? [`Health record already exists for ${dateStr}`] : [],
      parsed,
    };
  });
}
