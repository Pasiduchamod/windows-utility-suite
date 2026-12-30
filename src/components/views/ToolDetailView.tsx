import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  Play,
} from "lucide-react";
import { SelectedFile } from "../../types/file";
import { DownloadOutput } from "../../types/queue";
import { ToolDefinition } from "../../types/tool";
import { formatBytes } from "../../services/fileValidation";
import { FileDropZone } from "../common/FileDropZone";
import { FileListTable } from "../common/FileListTable";
import { ToolIcon } from "../common/ToolIcon";
import { ToolOptionsPanel } from "../common/ToolOptionsPanel";

interface ToolDetailViewProps {
  tool: ToolDefinition;
  files: SelectedFile[];
  engineOnline: boolean;
  onBack: () => void;
  onFilesAdded: (files: SelectedFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearFiles: () => void;
  onRunTool: (
    tool: ToolDefinition,
    files: SelectedFile[],
    options: Record<string, unknown>,
    onProgress: (percent: number, message: string) => void
  ) => Promise<DownloadOutput[]>;
}

export function ToolDetailView({
  tool,
  files,
  engineOnline,
  onBack,
  onFilesAdded,
  onRemoveFile,
  onClearFiles,
  onRunTool,
}: ToolDetailViewProps) {
  const isReady = tool.status === "ready";
  const [options, setOptions] = useState<Record<string, unknown>>({});
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [downloads, setDownloads] = useState<DownloadOutput[]>([]);

  const handleRun = async () => {
    setError(null);
    setDownloads([]);
    setProgress(1);
    setProgressMessage("Starting…");
    setProcessing(true);
    try {
      const results = await onRunTool(tool, files, options, (pct, msg) => {
        setProgress(pct);
        setProgressMessage(msg);
      });
      setProgress(100);
      setProgressMessage("Completed");
      setDownloads(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-accent-600 dark:hover:text-accent-400 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back
      </button>

      {/* Clean Tool Header */}
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-md border border-[#e2e5ea] dark:border-[#323946] bg-white dark:bg-[#222730] flex items-center justify-center text-accent-600 dark:text-accent-400 shrink-0 shadow-xs">
          <ToolIcon name={tool.icon} className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-[17px] font-semibold text-slate-900 dark:text-slate-100">
            {tool.name}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {tool.shortDescription}
          </p>
        </div>
      </div>

      {/* Coming soon notice (only for unavailable tools) */}
      {!isReady && (
        <div className="rounded-md border border-slate-200 dark:border-slate-700 bg-[#f8f9fb] dark:bg-[#191d23] px-4 py-3 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
          <Clock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <span>This tool is coming soon.</span>
        </div>
      )}

      {isReady && !engineOnline && (
        <div className="rounded-md border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>Preparing tool… please wait a moment and try again.</span>
        </div>
      )}

      {/* Step 1: Add Files */}
      <section className="space-y-2.5">
        <FileDropZone
          existingFiles={files}
          acceptedExtensions={tool.acceptedExtensions}
          multiFile={tool.multiFile}
          onFilesAdded={(added) => {
            setError(null);
            setDownloads([]);
            onFilesAdded(added);
          }}
        />
        <FileListTable files={files} onRemove={onRemoveFile} onClearAll={onClearFiles} />
      </section>

      {/* Step 2: Options & Action */}
      <section className="bg-white dark:bg-[#1c2026] border border-[#e2e5ea] dark:border-[#2e3440] rounded-md p-4 shadow-xs space-y-4">
        <ToolOptionsPanel
          tool={tool}
          options={options}
          onChange={(patch) => setOptions((prev) => ({ ...prev, ...patch }))}
        />

        {processing && (
          <div className="rounded border border-accent-200 dark:border-accent-800 bg-accent-50/60 dark:bg-accent-950/30 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-accent-800 dark:text-accent-200 truncate">
                {progressMessage || "Processing…"}
              </span>
              <span className="font-semibold text-accent-700 dark:text-accent-300 tabular-nums ml-2">
                {progress}%
              </span>
            </div>
            <div className="w-full h-2 bg-accent-100 dark:bg-slate-700 rounded overflow-hidden">
              <div
                className="h-full bg-accent-600 transition-all duration-200"
                style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="rounded border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {downloads.length > 0 && (
          <div className="rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              Done! Your file is ready.
            </div>
            <div className="space-y-1.5">
              {downloads.map((d) => (
                <div
                  key={d.url}
                  className="flex items-center justify-between gap-3 bg-white dark:bg-[#1c2026] border border-emerald-200/80 dark:border-emerald-800/80 rounded px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                      {d.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {formatBytes(d.size)}
                      {d.file_count ? ` · ${d.file_count} files inside` : ""}
                    </div>
                  </div>
                  <a
                    href={d.url}
                    download={d.name}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-medium shrink-0 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Save File
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-2 flex items-center justify-end border-t border-[#f0f2f5] dark:border-[#2a303a]">
          <button
            type="button"
            disabled={!isReady || !engineOnline || files.length === 0 || processing}
            onClick={handleRun}
            className="h-9 px-5 inline-flex items-center gap-1.5 text-xs font-medium rounded border border-accent-600 bg-accent-600 text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-accent-700 transition-colors"
          >
            {processing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {progress}%
              </>
            ) : isReady ? (
              <>
                <Play className="w-3.5 h-3.5" />
                Start
              </>
            ) : (
              "Coming Soon"
            )}
          </button>
        </div>
      </section>
    </div>
  );
}
