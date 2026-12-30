import { ToolDefinition } from "../../types/tool";
import { ToolIcon } from "./ToolIcon";

interface ToolCardProps {
  tool: ToolDefinition;
  onSelect: (tool: ToolDefinition) => void;
}

export function ToolCard({ tool, onSelect }: ToolCardProps) {
  const isComingSoon = tool.status !== "ready";

  return (
    <button
      type="button"
      onClick={() => onSelect(tool)}
      className="w-full text-left bg-white dark:bg-[#1c2026] border border-[#e2e5ea] dark:border-[#2e3440] rounded-lg p-4 hover:border-accent-500 transition-colors flex items-start gap-3"
    >
      <div className="w-9 h-9 rounded-md bg-[#f5f7fa] dark:bg-[#262c36] flex items-center justify-center text-accent-600 dark:text-accent-400 shrink-0 mt-0.5">
        <ToolIcon name={tool.icon} className="w-4 h-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100 truncate">
            {tool.name}
          </span>
          {isComingSoon && (
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 shrink-0">
              Soon
            </span>
          )}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
          {tool.shortDescription}
        </p>
      </div>
    </button>
  );
}
