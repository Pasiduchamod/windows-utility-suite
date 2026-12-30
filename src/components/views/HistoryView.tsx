import { History, Trash2 } from "lucide-react";
import { HistoryEntry } from "../../types/queue";

interface HistoryViewProps {
  entries: HistoryEntry[];
  onClearHistory: () => void;
}

export function HistoryView({ entries, onClearHistory }: HistoryViewProps) {
  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
            Processing History
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Stored strictly locally on this computer. No document contents are ever logged.
          </p>
        </div>

        <button
          type="button"
          disabled={entries.length === 0}
          onClick={onClearHistory}
          className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded border border-[#d6dae1] dark:border-[#343b48] bg-white dark:bg-[#222730] text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:text-red-600 dark:hover:text-red-400 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear History
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="bg-white dark:bg-[#1c2026] border border-[#e2e5ea] dark:border-[#2e3440] rounded-md py-16 px-6 text-center shadow-xs">
          <div className="w-10 h-10 rounded-full bg-[#f5f7fa] dark:bg-[#262c36] border border-[#e2e5ea] dark:border-[#323946] flex items-center justify-center mx-auto text-slate-400">
            <History className="w-5 h-5" />
          </div>
          <h3 className="text-[14px] font-semibold text-slate-800 dark:text-slate-100 mt-3">
            No history entries yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Completed and failed local jobs will appear here once processing engines are enabled.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#1c2026] border border-[#e2e5ea] dark:border-[#2e3440] rounded-md overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e2e5ea] dark:border-[#2e3440] bg-[#f9fafb] dark:bg-[#222730] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">Tool</th>
                <th className="py-2.5 px-3 font-medium">Summary</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Finished</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f2f5] dark:divide-[#2a303a]">
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="py-2.5 px-4 text-xs font-medium text-slate-800 dark:text-slate-100">
                    {entry.toolName}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-300">
                    {entry.summary}
                  </td>
                  <td className="py-2.5 px-3 text-xs capitalize text-slate-700 dark:text-slate-300">
                    {entry.status}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400 text-right tabular-nums">
                    {new Date(entry.finishedAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
