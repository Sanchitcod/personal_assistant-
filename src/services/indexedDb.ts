import type { VerifiedMedicalReport } from '@/types/healthRecords';

const DB_NAME = 'morrow_intelligence_db';
const DB_VERSION = 1;
const STORE_REPORTS = 'medical_reports';
const STORE_PREVIEWS = 'report_previews';
const LEGACY_REPORTS_KEY = 'morrow_medical_reports_v1';
const MIGRATION_FLAG = 'morrow_idb_migrated_v1';

function isIndexedDBAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_REPORTS)) {
        db.createObjectStore(STORE_REPORTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PREVIEWS)) {
        db.createObjectStore(STORE_PREVIEWS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function readLegacyReports(): VerifiedMedicalReport[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(LEGACY_REPORTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function loadMedicalReportsAsync(): Promise<VerifiedMedicalReport[]> {
  if (!isIndexedDBAvailable()) {
    return readLegacyReports();
  }

  try {
    const db = await openDB();

    // One-time safe migration from localStorage -> IndexedDB
    if (
      typeof window !== 'undefined' &&
      window.localStorage &&
      !window.localStorage.getItem(MIGRATION_FLAG)
    ) {
      const legacy = readLegacyReports();
      if (legacy.length > 0) {
        const tx = db.transaction([STORE_REPORTS, STORE_PREVIEWS], 'readwrite');
        const repStore = tx.objectStore(STORE_REPORTS);
        const prevStore = tx.objectStore(STORE_PREVIEWS);
        for (const r of legacy) {
          const { previewDataUrl, ...metaOnly } = r;
          repStore.put(metaOnly);
          if (previewDataUrl) {
            prevStore.put({ id: r.id, dataUrl: previewDataUrl });
          }
        }
        await new Promise<void>((res, rej) => {
          tx.oncomplete = () => res();
          tx.onerror = () => rej(tx.error);
        });
      }
      window.localStorage.setItem(MIGRATION_FLAG, 'true');
    }

    const tx = db.transaction([STORE_REPORTS, STORE_PREVIEWS], 'readonly');
    const repReq = tx.objectStore(STORE_REPORTS).getAll();
    const prevReq = tx.objectStore(STORE_PREVIEWS).getAll();

    const [reports, previews] = await Promise.all([
      new Promise<VerifiedMedicalReport[]>((res, rej) => {
        repReq.onsuccess = () => res(repReq.result || []);
        repReq.onerror = () => rej(repReq.error);
      }),
      new Promise<{ id: string; dataUrl: string }[]>((res, rej) => {
        prevReq.onsuccess = () => res(prevReq.result || []);
        prevReq.onerror = () => rej(prevReq.error);
      }),
    ]);

    const previewMap = new Map(previews.map((p) => [p.id, p.dataUrl]));
    return reports
      .map((r) => ({ ...r, previewDataUrl: previewMap.get(r.id) }))
      .sort((a, b) => b.testDate.localeCompare(a.testDate));
  } catch {
    return readLegacyReports();
  }
}

export async function saveMedicalReportAsync(
  report: VerifiedMedicalReport
): Promise<void> {
  if (!isIndexedDBAvailable()) {
    const existing = readLegacyReports().filter((r) => r.id !== report.id);
    try {
      window.localStorage.setItem(
        LEGACY_REPORTS_KEY,
        JSON.stringify([report, ...existing])
      );
    } catch {
      // ignore quota error
    }
    return;
  }

  const db = await openDB();
  const { previewDataUrl, ...metaOnly } = report;
  const tx = db.transaction([STORE_REPORTS, STORE_PREVIEWS], 'readwrite');
  tx.objectStore(STORE_REPORTS).put(metaOnly);
  if (previewDataUrl) {
    tx.objectStore(STORE_PREVIEWS).put({ id: report.id, dataUrl: previewDataUrl });
  }
  await new Promise<void>((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

export async function deleteMedicalReportAsync(id: string): Promise<void> {
  if (!isIndexedDBAvailable()) {
    const next = readLegacyReports().filter((r) => r.id !== id);
    try {
      window.localStorage.setItem(LEGACY_REPORTS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    return;
  }

  const db = await openDB();
  const tx = db.transaction([STORE_REPORTS, STORE_PREVIEWS], 'readwrite');
  tx.objectStore(STORE_REPORTS).delete(id);
  tx.objectStore(STORE_PREVIEWS).delete(id);
  await new Promise<void>((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
