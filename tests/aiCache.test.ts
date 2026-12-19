import { describe, expect, it } from 'vitest';
import { createDemoDataset } from '../src/data/demoData';
import { buildDatasetFingerprint, clearAICache } from '../src/services/aiClient';

describe('AI Response Caching & Dataset Fingerprinting', () => {
  it('generates identical deterministic fingerprints for unchanged datasets', () => {
    const d1 = createDemoDataset();
    const d2 = createDemoDataset();
    const fp1 = buildDatasetFingerprint(d1, 'dash:ytd::');
    const fp2 = buildDatasetFingerprint(d2, 'dash:ytd::');
    expect(fp1).toBe(fp2);
    expect(fp1.startsWith('morrow_ai_')).toBe(true);
  });

  it('invalidates fingerprint when scope, currency, or transaction amounts change', () => {
    const base = createDemoDataset();
    const fpBase = buildDatasetFingerprint(base, 'dash:ytd::');

    const fpScope = buildDatasetFingerprint(base, 'dash:30d::');
    expect(fpScope).not.toBe(fpBase);

    const changedTx = createDemoDataset();
    changedTx.transactions[0] = {
      ...changedTx.transactions[0],
      amount: changedTx.transactions[0].amount + 250,
    };
    expect(buildDatasetFingerprint(changedTx, 'dash:ytd::')).not.toBe(fpBase);

    const changedCurrency = createDemoDataset();
    changedCurrency.settings.currency = 'INR';
    expect(buildDatasetFingerprint(changedCurrency, 'dash:ytd::')).not.toBe(fpBase);
  });

  it('does not leak sensitive transaction descriptions or amounts in the cache key', () => {
    const d = createDemoDataset();
    d.transactions[0] = {
      ...d.transactions[0],
      description: 'CONFIDENTIAL_EMPLOYER_SECRET',
      amount: 987654,
    };
    const fp = buildDatasetFingerprint(d, 'dash:all::');
    expect(fp).not.toContain('CONFIDENTIAL_EMPLOYER_SECRET');
    expect(fp).not.toContain('987654');
  });

  it('clears cache safely without throwing when sessionStorage is unavailable', () => {
    expect(() => clearAICache()).not.toThrow();
  });
});
