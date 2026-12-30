import { useMemo } from "react";
import {
  Archive,
  ArrowRight,
  FileSpreadsheet,
  FileText,
  Film,
  Image,
  Music,
} from "lucide-react";
import { TOOL_CATALOG } from "../../data/toolCatalog";
import { SelectedFile } from "../../types/file";
import { NavSectionId, ToolDefinition } from "../../types/tool";
import { FileDropZone } from "../common/FileDropZone";
import { FileListTable } from "../common/FileListTable";
import { ToolIcon } from "../common/ToolIcon";

interface HomeViewProps {
  workspaceFiles: SelectedFile[];
  engineOnline: boolean;
  onFilesAdded: (files: SelectedFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearFiles: () => void;
  onSelectTool: (tool: ToolDefinition) => void;
  onSelectToolWithFiles: (tool: ToolDefinition, files: SelectedFile[]) => void;
  onNavigate: (section: NavSectionId) => void;
  queueCount: number;
}

const CATEGORIES: {
  id: NavSectionId;
  label: string;
  icon: typeof FileText;
}[] = [
  { id: "pdf", label: "PDF", icon: FileText },
  { id: "video", label: "Video", icon: Film },
  { id: "audio", label: "Audio", icon: Music },
  { id: "image", label: "Images", icon: Image },
  { id: "document", label: "Documents", icon: FileSpreadsheet },
  { id: "archive", label: "Archives", icon: Archive },
];

export function HomeView({
  workspaceFiles,
  engineOnline,
  onFilesAdded,
  onRemoveFile,
  onClearFiles,
  onSelectToolWithFiles,
  onNavigate,
}: HomeViewProps) {
  const { detectedLabels, suggestedTools } = useMemo(() => {
    if (workspaceFiles.length === 0) {
      return { detectedLabels: [] as string[], suggestedTools: [] as ToolDefinition[] };
    }

    const exts = Array.from(
      new Set(workspaceFiles.map((f) => f.extension.toLowerCase()).filter(Boolean))
    );
    const labels = exts.map((e) => e.replace(".", "").toUpperCase());

    const matching = TOOL_CATALOG.filter((tool) => {
      if (tool.status !== "ready") return false;
      if (tool.id === "archive.create-zip") return true;
      if (tool.acceptedExtensions.length === 0) return false;
      const accepted = tool.acceptedExtensions.map((a) => a.toLowerCase());
      return exts.some((e) => accepted.includes(e));
    });

    const sorted = [...matching].sort((a, b) => {
      const aMatchAll =
        a.id === "archive.create-zip" ||
        exts.every((e) => a.acceptedExtensions.map((x) => x.toLowerCase()).includes(e));
      const bMatchAll =
        b.id === "archive.create-zip" ||
        exts.every((e) => b.acceptedExtensions.map((x) => x.toLowerCase()).includes(e));
      if (aMatchAll !== bMatchAll) return aMatchAll ? -1 : 1;
      if (a.id === "archive.create-zip") return 1;
      if (b.id === "archive.create-zip") return -1;
      return 0;
    });

    return { detectedLabels: labels, suggestedTools: sorted.slice(0, 12) };
  }, [workspaceFiles]);

  const handleOpenSuggestedTool = (tool: ToolDefinition) => {
    const accepted = tool.acceptedExtensions.map((e) => e.toLowerCase());
    let compatible = workspaceFiles.filter(
      (f) => accepted.length === 0 || accepted.includes(f.extension.toLowerCase())
    );
    if (!tool.multiFile && compatible.length > 1) {
      compatible = [compatible[0]];
    }
    onSelectToolWithFiles(tool, compatible);
  };

  return (
    <div className="max-w-4xl mx-auto py-8 sm:py-12 space-y-10">
      {/* Simple Centered Heading */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
          Drop a file to get started
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Convert, compress, merge, or edit files offline.
        </p>
        {!engineOnline && (
          <p className="text-xs text-amber-700 dark:text-amber-300 pt-1">
            Preparing tools…
          </p>
        )}
      </div>

      {/* Single Clean Drop Zone */}
      <div className="space-y-4">
        <FileDropZone
          existingFiles={workspaceFiles}
          acceptedExtensions={[]}
          multiFile={true}
          onFilesAdded={onFilesAdded}
        />

        <FileListTable
          files={workspaceFiles}
          onRemove={onRemoveFile}
          onClearAll={onClearFiles}
        />

        {workspaceFiles.length > 0 && (
          <div className="pt-2 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                What do you want to do?
              </span>
              {detectedLabels.map((lbl) => (
                <span
                  key={lbl}
                  className="px-2 py-0.5 text-[11px] font-semibold rounded bg-accent-50 text-accent-700 border border-accent-200 dark:bg-accent-950/60 dark:text-accent-300 dark:border-accent-800"
                >
                  {lbl}
                </span>
              ))}
            </div>

            {suggestedTools.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {suggestedTools.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleOpenSuggestedTool(tool)}
                    className="group flex items-center justify-between gap-3 px-4 py-3.5 rounded-lg border border-[#e2e5ea] dark:border-[#2e3440] bg-white dark:bg-[#1c2026] hover:border-accent-500 text-left transition-colors"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <ToolIcon
                        name={tool.icon}
                        className="w-4.5 h-4.5 text-accent-600 dark:text-accent-400 shrink-0"
                      />
                      <span className="text-[13px] font-medium text-slate-800 dark:text-slate-100 truncate">
                        {tool.name}
                      </span>
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-accent-600 shrink-0 transition-colors" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Simple Large Category Grid */}
      {workspaceFiles.length === 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onNavigate(cat.id)}
                className="group bg-white dark:bg-[#1c2026] border border-[#e2e5ea] dark:border-[#2e3440] hover:border-accent-500 rounded-lg py-7 px-4 flex flex-col items-center gap-3 transition-colors"
              >
                <Icon className="w-7 h-7 text-accent-600 dark:text-accent-400" />
                <span className="text-[15px] font-medium text-slate-800 dark:text-slate-100">
                  {cat.label}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
