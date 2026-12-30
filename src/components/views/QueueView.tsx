import { Download, ListChecks, Trash2 } from "lucide-react";
import { QueueJob } from "../../types/queue";

interface QueueViewProps {
  jobs: QueueJob[];
  onRemoveCompleted: () => void;
  onClearAll: () => void;
}

const STATUS_STYLES: Record<QueueJob["status"], string> = {
  pending: "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
  processing: "border-accent-200 bg-accent-50 text-accent-700 dark:border-accent-800 dark:bg-accent-950/50 dark:text-accent-300",
  completed: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
  failed: "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300",
  cancelled: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
};

export function QueueView({
  jobs,
  onRemoveCompleted,
  onClearAll,
}: QueueViewProps) {
  const completedCount = jobs.filter((j) => j.status === "completed").length;
  const failedCount = jobs.filter((j) => j.status === "failed").length;
  const activeCount = jobs.filter((j) => j.status === "processing").length;

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="bg-white dark:bg-[#1c2026] border border-[#e2e5ea] dark:border-[#2e3440] rounded-md px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="text-slate-600 dark:text-slate-400">
            Total: <strong className="text-slate-900 dark:text-slate-100">{jobs.length}</strong>
          </span>
          <span className="text-slate-600 dark:text-slate-400">
            Active: <strong className="text-slate-900 dark:text-slate-100">{activeCount}</strong>
          </span>
          <span className="text-slate-600 dark:text-slate-400">
            Completed: <strong className="text-emerald-700 dark:text-emerald-400">{completedCount}</strong>
          </span>
          <span className="text-slate-600 dark:text-slate-400">
            Failed: <strong className="text-red-600 dark:text-red-400">{failedCount}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={completedCount === 0}
            onClick={onRemoveCompleted}
            className="h-7 px-2.5 text-xs font-medium rounded border border-[#d6dae1] dark:border-[#343b48] bg-white dark:bg-[#222730] text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-[#2a303a]"
          >
            Remove Completed
          </button>
          <button
            type="button"
            disabled={jobs.length === 0}
            onClick={onClearAll}
            className="h-7 px-2.5 inline-flex items-center gap-1 text-xs font-medium rounded border border-[#d6dae1] dark:border-[#343b48] bg-white dark:bg-[#222730] text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:text-red-600 dark:hover:text-red-400"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Queue
          </button>
        </div>
      </div>

      {jobs.length === 0 ? (
        <div className="bg-white dark:bg-[#1c2026] border border-[#e2e5ea] dark:border-[#2e3440] rounded-md py-16 px-6 text-center shadow-xs">
          <div className="w-10 h-10 rounded-full bg-[#f5f7fa] dark:bg-[#262c36] border border-[#e2e5ea] dark:border-[#323946] flex items-center justify-center mx-auto text-slate-400">
            <ListChecks className="w-5 h-5" />
          </div>
          <h3 className="text-[14px] font-semibold text-slate-800 dark:text-slate-100 mt-3">
            No jobs in the queue yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            Open any Ready tool (PDF, Image, or Archive), add your files, and click{" "}
            <strong>Process Now</strong> to run real local conversions and track them here.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#1c2026] border border-[#e2e5ea] dark:border-[#2e3440] rounded-md overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e2e5ea] dark:border-[#2e3440] bg-[#f9fafb] dark:bg-[#222730] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">Tool</th>
                <th className="py-2.5 px-3 font-medium">Files</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium w-40">Progress</th>
                <th className="py-2.5 px-4 font-medium text-right">Output</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f2f5] dark:divide-[#2a303a]">
              {jobs.map((job) => (
                <tr key={job.id}>
                  <td className="py-2.5 px-4 text-xs">
                    <div className="font-medium text-slate-800 dark:text-slate-100">
                      {job.toolName}
                    </div>
                    {job.error && (
                      <div className="text-[11px] text-red-600 dark:text-red-400 mt-0.5 truncate max-w-xs" title={job.error}>
                        {job.error}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    {job.inputFiles.length}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border capitalize ${STATUS_STYLES[job.status]}`}
                    >
                      {job.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-700 rounded overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            job.status === "failed" ? "bg-red-500" : "bg-accent-600"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, job.progress))}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-slate-500 tabular-nums w-8 text-right">
                        {job.progress}%
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {job.downloads && job.downloads.length > 0 ? (
                      <a
                        href={job.downloads[0].url}
                        download={job.downloads[0].name}
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Save
                      </a>
                    ) : (
                      <span className="text-[11px] text-slate-400">—</span>
                    )}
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
