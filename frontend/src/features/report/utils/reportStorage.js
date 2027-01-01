/**
 * Browser-local persistence for Phase 13 user report edits (`userOverrides`).
 * Keeps original AI `generatedReport` data untouched.
 * NOTE: Stored in localStorage only — edits do NOT sync across devices.
 */

const REPORT_STORAGE_KEY = 'briefready.reportEdits.v1';

function readAllStored() {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(REPORT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllStored(data) {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(REPORT_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadReportOverrides(reportKey) {
  if (!reportKey) return {};
  const all = readAllStored();
  const entry = all[reportKey];
  if (!entry || typeof entry !== 'object') return {};
  return entry.overrides && typeof entry.overrides === 'object' ? entry.overrides : {};
}

export function loadReportSavedAt(reportKey) {
  if (!reportKey) return null;
  const all = readAllStored();
  return all[reportKey]?.savedAt || null;
}

export function saveReportOverrides(reportKey, overrides) {
  if (!reportKey) return null;
  const all = readAllStored();
  const now = new Date().toISOString();
  all[reportKey] = {
    overrides: overrides || {},
    savedAt: now,
  };
  const ok = writeAllStored(all);
  return ok ? now : null;
}

export function clearReportOverrides(reportKey) {
  if (!reportKey) return;
  const all = readAllStored();
  delete all[reportKey];
  writeAllStored(all);
}
