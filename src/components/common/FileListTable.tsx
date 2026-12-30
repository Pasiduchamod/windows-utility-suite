import { FileText, Trash2, X } from "lucide-react";
import { SelectedFile } from "../../types/file";
import { formatBytes } from "../../services/fileValidation";

interface FileListTableProps {
  files: SelectedFile[];
  onRemove: (id: string) => void;
  onClearAll: () => void;
}

export function FileListTable({ files, onRemove, onClearAll }: FileListTableProps) {
  if (files.length === 0) return null;

  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);

  return (
    <div className="bg-white dark:bg-[#1c2026] border border-[#e2e5ea] dark:border-[#2e3440] rounded-md overflow-hidden shadow-xs">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#e2e5ea] dark:border-[#2e3440] bg-[#f9fafb] dark:bg-[#222730]">
        <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
          {files.length} {files.length === 1 ? "file" : "files"} · {formatBytes(totalBytes)}
        </span>
        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear all
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#eef0f3] dark:border-[#2a303a] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th className="py-2 px-3.5 font-medium">File Name</th>
              <th className="py-2 px-3 font-medium">Type</th>
              <th className="py-2 px-3 font-medium text-right">Size</th>
              <th className="py-2 px-3 font-medium w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f3f5] dark:divide-[#262c36]">
            {files.map((file) => (
              <tr
                key={file.id}
                className="hover:bg-[#f9fafb] dark:hover:bg-[#21262e] transition-colors"
              >
                <td className="py-2 px-3.5 text-xs text-slate-800 dark:text-slate-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate font-medium" title={file.path}>
                      {file.name}
                    </span>
                  </div>
                </td>
                <td className="py-2 px-3 text-xs text-slate-500 dark:text-slate-400 uppercase">
                  {file.extension.replace(".", "") || "file"}
                </td>
                <td className="py-2 px-3 text-xs text-slate-600 dark:text-slate-300 text-right tabular-nums">
                  {formatBytes(file.size)}
                </td>
                <td className="py-2 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => onRemove(file.id)}
                    title="Remove file"
                    className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
