import { HistoryEntry } from "../types/queue";
import { AppSettings } from "../types/settings";

const SETTINGS_KEY = "utility-suite:settings:v1";
const HISTORY_KEY = "utility-suite:history:v1";

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "light",
  defaultOutputDir: "",
  tempDir: "",
  maxConcurrency: 2,
  preserveOriginalNames: true,
  autoOpenOutputFolder: false,
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      maxConcurrency: Math.min(8, Math.max(1, Number(parsed.maxConcurrency) || 2)),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, 200)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearStoredHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore
  }
}
