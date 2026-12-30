export type ThemeMode = "light" | "dark";

export interface AppSettings {
  theme: ThemeMode;
  defaultOutputDir: string;
  tempDir: string;
  maxConcurrency: number;
  preserveOriginalNames: boolean;
  autoOpenOutputFolder: boolean;
}

export interface DependencyInfo {
  id: string;
  name: string;
  command: string;
  purpose: string;
  installed: boolean;
  version: string | null;
  path: string | null;
}

export interface SystemPaths {
  tempDir: string;
  defaultOutputDir: string;
  appDataDir: string;
}
