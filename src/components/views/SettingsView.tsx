import { useEffect, useState } from "react";
import { FolderOpen } from "lucide-react";
import { AppSettings, SystemPaths } from "../../types/settings";
import {
  getSystemPaths,
  openPathNative,
  pickDirectoryNative,
} from "../../services/tauriBridge";

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearHistory: () => void;
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onClearHistory,
}: SettingsViewProps) {
  const [paths, setPaths] = useState<SystemPaths | null>(null);

  useEffect(() => {
    getSystemPaths().then(setPaths).catch(() => {});
  }, []);

  const handleChooseOutputDir = async () => {
    const selected = await pickDirectoryNative();
    if (selected) {
      onUpdateSettings({ defaultOutputDir: selected });
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Appearance */}
      <section className="bg-white dark:bg-[#1c2026] border border-[#e2e5ea] dark:border-[#2e3440] rounded-md p-5 shadow-xs space-y-3">
        <div>
          <h2 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
            Appearance
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Choose between classic Light mode and Dark mode.
          </p>
        </div>

        <div className="flex items-center gap-2 pt-1">
          {(["light", "dark"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onUpdateSettings({ theme: mode })}
              className={`h-8 px-4 text-xs font-medium rounded border capitalize transition-colors ${
                settings.theme === mode
                  ? "border-accent-600 bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-300 dark:border-accent-500"
                  : "border-[#d6dae1] dark:border-[#343b48] bg-white dark:bg-[#222730] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#2a303a]"
              }`}
            >
              {mode} Theme
            </button>
          ))}
        </div>
      </section>

      {/* Output & Preferences */}
      <section className="bg-white dark:bg-[#1c2026] border border-[#e2e5ea] dark:border-[#2e3440] rounded-md p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
            Files &amp; Preferences
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Choose where converted files are saved and how they are named.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Default Output Folder
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                readOnly
                value={settings.defaultOutputDir || paths?.defaultOutputDir || "Default Downloads folder"}
                className="flex-1 h-8 px-3 text-xs rounded border border-[#d6dae1] dark:border-[#343b48] bg-[#f9fafb] dark:bg-[#222730] text-slate-700 dark:text-slate-300"
              />
              <button
                type="button"
                onClick={handleChooseOutputDir}
                className="h-8 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded border border-[#d6dae1] dark:border-[#343b48] bg-white dark:bg-[#222730] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#2a303a]"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                Browse
              </button>
              {paths?.defaultOutputDir && !paths.defaultOutputDir.startsWith("Desktop preview") && (
                <button
                  type="button"
                  onClick={() => openPathNative(paths.defaultOutputDir)}
                  className="h-8 px-3 text-xs font-medium rounded border border-[#d6dae1] dark:border-[#343b48] bg-white dark:bg-[#222730] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#2a303a]"
                >
                  Open
                </button>
              )}
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 pt-3 border-t border-[#f0f2f5] dark:border-[#2a303a] cursor-pointer">
            <div>
              <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                Keep original filenames
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Never overwrite your original files.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.preserveOriginalNames}
              onChange={(e) => onUpdateSettings({ preserveOriginalNames: e.target.checked })}
              className="h-4 w-4 accent-accent-600"
            />
          </label>

          <label className="flex items-center justify-between gap-4 pt-3 border-t border-[#f0f2f5] dark:border-[#2a303a] cursor-pointer">
            <div>
              <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                Open output folder when done
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Automatically show finished files in Explorer.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoOpenOutputFolder}
              onChange={(e) => onUpdateSettings({ autoOpenOutputFolder: e.target.checked })}
              className="h-4 w-4 accent-accent-600"
            />
          </label>
        </div>
      </section>

      {/* Privacy & Data */}
      <section className="bg-white dark:bg-[#1c2026] border border-[#e2e5ea] dark:border-[#2e3440] rounded-md p-5 shadow-xs flex items-center justify-between gap-4">
        <div>
          <h2 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
            Clear History
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Remove your locally saved list of past conversions.
          </p>
        </div>
        <button
          type="button"
          onClick={onClearHistory}
          className="h-8 px-3 text-xs font-medium rounded border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70 transition-colors shrink-0"
        >
          Clear History
        </button>
      </section>
    </div>
  );
}
