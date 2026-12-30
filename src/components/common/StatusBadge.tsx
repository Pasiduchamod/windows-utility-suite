import { ToolStatus } from "../../types/tool";

export function StatusBadge({
  status,
  phase,
}: {
  status: ToolStatus;
  phase: number;
}) {
  if (status === "ready") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
        Ready
      </span>
    );
  }

  return (
    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
      Coming soon · P{phase}
    </span>
  );
}
