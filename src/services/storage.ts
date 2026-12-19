import { createDemoDataset, createEmptyDataset } from '@/data/demoData';
import type { AppDataset } from '@/types/domain';

export const STORAGE_KEY = 'morrow_intelligence_dataset_v1';
const LEGACY_STORAGE_KEY = 'verve_intelligence_dataset_v1';

/**
 * Abstract storage interface so LocalStorage can be swapped for a database backend
 * (e.g. Postgres / SQLite / Supabase) without changing UI or analytics consumers.
 */
export interface StorageAdapter {
  load(): AppDataset;
  save(dataset: AppDataset): void;
  clear(): AppDataset;
  resetToDemo(): AppDataset;
}

function isValidDataset(value: unknown): value is AppDataset {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return (
    Array.isArray(obj.transactions) &&
    Array.isArray(obj.budgets) &&
    Array.isArray(obj.goals) &&
    Array.isArray(obj.healthRecords) &&
    typeof obj.settings === 'object' &&
    obj.settings !== null
  );
}

export class LocalStorageAdapter implements StorageAdapter {
  private readonly key: string;

  constructor(key = STORAGE_KEY) {
    this.key = key;
  }

  load(): AppDataset {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDemoDataset();
    }
    try {
      let raw = window.localStorage.getItem(this.key);
      // One-time seamless migration from legacy storage key
      if (!raw && this.key === STORAGE_KEY) {
        const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacy) {
          raw = legacy;
          window.localStorage.setItem(this.key, legacy);
        }
      }
      if (!raw) {
        const initial = createDemoDataset();
        this.save(initial);
        return initial;
      }
      const parsed: unknown = JSON.parse(raw);
      if (!isValidDataset(parsed)) {
        const fallback = createDemoDataset();
        this.save(fallback);
        return fallback;
      }
      return parsed;
    } catch {
      return createDemoDataset();
    }
  }

  save(dataset: AppDataset): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(this.key, JSON.stringify(dataset));
    } catch (err) {
      console.error('Failed to persist dataset to localStorage:', err);
    }
  }

  clear(): AppDataset {
    const empty = createEmptyDataset();
    this.save(empty);
    return empty;
  }

  resetToDemo(): AppDataset {
    const demo = createDemoDataset();
    this.save(demo);
    return demo;
  }
}

export const defaultStorage: StorageAdapter = new LocalStorageAdapter();

export const FINANCE_CSV_TEMPLATE = [
  'Date,Description,Category,Type,Amount',
  '2026-12-01,Monthly Salary,Salary,income,3800',
  '2026-12-03,Whole Foods Groceries,Groceries,expense,142.50',
  '2026-12-05,Metro Transit Pass,Transport,expense,78',
  '2026-12-08,Coffee & Lunch,Food & Dining,expense,24.75',
].join('\n');

export const HEALTH_CSV_TEMPLATE = [
  'Date,Weight (kg),Calories,Protein (g),Workout Type,Workout Duration (min),Sleep (hours),Water (litres),Notes',
  '2026-12-01,73.5,2210,142,Strength,55,7.5,2.9,Solid morning lift',
  '2026-12-03,73.4,2180,145,Running,40,7.7,3.0,Easy 6km run',
  '2026-12-05,73.3,2240,138,Rest,0,7.4,2.7,Recovery day',
].join('\n');
