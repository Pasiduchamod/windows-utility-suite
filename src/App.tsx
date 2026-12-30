import { useCallback, useEffect, useMemo, useState } from "react";
import { CATEGORIES, TOOL_CATALOG } from "./data/toolCatalog";
import { SelectedFile } from "./types/file";
import { DownloadOutput, HistoryEntry, QueueJob } from "./types/queue";
import { AppSettings } from "./types/settings";
import { NavSectionId, ToolDefinition } from "./types/tool";
import {
  clearStoredHistory,
  loadHistory,
  loadSettings,
  saveHistory,
  saveSettings,
} from "./services/storage";
import {
  checkLocalEngineHealth,
  runLocalEngineJob,
} from "./services/localEngineClient";
import { isTauriRuntime } from "./services/tauriBridge";
import { Sidebar } from "./components/layout/Sidebar";
import { Topbar } from "./components/layout/Topbar";
import { ToolCard } from "./components/common/ToolCard";
import { HomeView } from "./components/views/HomeView";
import { CategoryView } from "./components/views/CategoryView";
import { ToolDetailView } from "./components/views/ToolDetailView";
import { QueueView } from "./components/views/QueueView";
import { HistoryView } from "./components/views/HistoryView";
import { SettingsView } from "./components/views/SettingsView";

const SECTION_TITLES: Record<NavSectionId, string> = {
  home: "Home",
  pdf: "PDF Tools",
  video: "Video Tools",
  audio: "Audio Tools",
  image: "Image Tools",
  document: "Document Tools",
  archive: "Archive Tools",
  queue: "Processing Queue",
  history: "History",
  settings: "Settings",
};

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSectionId>("home");
  const [selectedTool, setSelectedTool] = useState<ToolDefinition | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [workspaceFiles, setWorkspaceFiles] = useState<SelectedFile[]>([]);
  const [toolFiles, setToolFiles] = useState<Record<string, SelectedFile[]>>({});
  const [queueJobs, setQueueJobs] = useState<QueueJob[]>([]);
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>(() => loadHistory());
  const [engineOnline, setEngineOnline] = useState(false);

  const isDesktop = useMemo(() => isTauriRuntime(), []);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveHistory(historyEntries);
  }, [historyEntries]);

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    const poll = async () => {
      const health = await checkLocalEngineHealth();
      if (!active) return;
      const online = health !== null;
      setEngineOnline(online);
      timer = window.setTimeout(poll, online ? 8000 : 1500);
    };
    poll();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleNavigate = (section: NavSectionId) => {
    setActiveSection(section);
    setSelectedTool(null);
    setSearchQuery("");
  };

  const handleSelectTool = (tool: ToolDefinition) => {
    setSelectedTool(tool);
    setActiveSection(tool.category);
    setSearchQuery("");
  };

  const handleSelectToolWithFiles = (tool: ToolDefinition, files: SelectedFile[]) => {
    if (files.length > 0) {
      setToolFiles((prev) => ({ ...prev, [tool.id]: files }));
    }
    setSelectedTool(tool);
    setActiveSection(tool.category);
    setSearchQuery("");
  };

  const handleClearHistory = () => {
    setHistoryEntries([]);
    clearStoredHistory();
  };

  const handleRunTool = useCallback(
    async (
      tool: ToolDefinition,
      files: SelectedFile[],
      options: Record<string, unknown>,
      onProgress: (percent: number, message: string) => void
    ): Promise<DownloadOutput[]> => {
      const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const now = Date.now();
      const newJob: QueueJob = {
        id: jobId,
        toolId: tool.id,
        toolName: tool.name,
        category: tool.category,
        inputFiles: files.map((f) => f.name),
        outputDir: settings.defaultOutputDir || "Local Download",
        status: "processing",
        progress: 1,
        createdAt: now,
        updatedAt: now,
        options,
      };
      setQueueJobs((prev) => [newJob, ...prev]);

      try {
        const res = await runLocalEngineJob(tool.id, files, options, (pct, msg) => {
          onProgress(pct, msg);
          setQueueJobs((prev) =>
            prev.map((j) =>
              j.id === jobId ? { ...j, progress: pct, updatedAt: Date.now() } : j
            )
          );
        });
        const downloads = res.downloads ?? [];
        const finishedAt = Date.now();

        setQueueJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  status: "completed",
                  progress: 100,
                  updatedAt: finishedAt,
                  downloads,
                }
              : j
          )
        );

        setHistoryEntries((prev) => [
          {
            id: jobId,
            toolId: tool.id,
            toolName: tool.name,
            category: tool.category,
            inputCount: files.length,
            outputDir: "Downloaded locally",
            status: "completed",
            finishedAt,
            summary: `Processed ${files.length} file(s) → ${downloads.map((d) => d.name).join(", ")}`,
          },
          ...prev,
        ]);

        return downloads;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const finishedAt = Date.now();

        setQueueJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? { ...j, status: "failed", progress: 100, updatedAt: finishedAt, error: msg }
              : j
          )
        );

        setHistoryEntries((prev) => [
          {
            id: jobId,
            toolId: tool.id,
            toolName: tool.name,
            category: tool.category,
            inputCount: files.length,
            outputDir: "—",
            status: "failed",
            finishedAt,
            summary: msg,
          },
          ...prev,
        ]);

        throw err;
      }
    },
    [settings.defaultOutputDir]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return TOOL_CATALOG.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.shortDescription.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.group.toLowerCase().includes(q) ||
        t.engine.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const currentTitle = searchQuery.trim()
    ? `Search: "${searchQuery.trim()}"`
    : selectedTool
    ? selectedTool.name
    : SECTION_TITLES[activeSection];

  const renderContent = () => {
    if (searchQuery.trim()) {
      return (
        <div className="max-w-6xl mx-auto space-y-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Found <strong className="text-slate-800 dark:text-slate-200">{searchResults.length}</strong>{" "}
            matching tool{searchResults.length === 1 ? "" : "s"}
          </div>
          {searchResults.length === 0 ? (
            <div className="bg-white dark:bg-[#1c2026] border border-[#e2e5ea] dark:border-[#2e3440] rounded-md py-12 px-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No tools matched <strong>"{searchQuery.trim()}"</strong>. Try searching for PDF, MP4,
              JPG, OCR, Word, or ZIP.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {searchResults.map((tool) => (
                <ToolCard key={tool.id} tool={tool} onSelect={handleSelectTool} />
              ))}
            </div>
          )}
        </div>
      );
    }

    if (selectedTool) {
      const files = toolFiles[selectedTool.id] ?? [];
      return (
        <ToolDetailView
          key={selectedTool.id}
          tool={selectedTool}
          files={files}
          engineOnline={engineOnline}
          onBack={() => setSelectedTool(null)}
          onFilesAdded={(added) =>
            setToolFiles((prev) => ({
              ...prev,
              [selectedTool.id]: [...(prev[selectedTool.id] ?? []), ...added],
            }))
          }
          onRemoveFile={(id) =>
            setToolFiles((prev) => ({
              ...prev,
              [selectedTool.id]: (prev[selectedTool.id] ?? []).filter((f) => f.id !== id),
            }))
          }
          onClearFiles={() =>
            setToolFiles((prev) => ({
              ...prev,
              [selectedTool.id]: [],
            }))
          }
          onRunTool={handleRunTool}
        />
      );
    }

    switch (activeSection) {
      case "home":
        return (
          <HomeView
            workspaceFiles={workspaceFiles}
            engineOnline={engineOnline}
            onFilesAdded={(added) => setWorkspaceFiles((prev) => [...prev, ...added])}
            onRemoveFile={(id) => setWorkspaceFiles((prev) => prev.filter((f) => f.id !== id))}
            onClearFiles={() => setWorkspaceFiles([])}
            onSelectTool={handleSelectTool}
            onSelectToolWithFiles={handleSelectToolWithFiles}
            onNavigate={handleNavigate}
            queueCount={queueJobs.length}
          />
        );
      case "pdf":
      case "video":
      case "audio":
      case "image":
      case "document":
      case "archive": {
        const category = CATEGORIES.find((c) => c.id === activeSection)!;
        const tools = TOOL_CATALOG.filter((t) => t.category === activeSection);
        return (
          <CategoryView
            category={category}
            tools={tools}
            onSelectTool={handleSelectTool}
          />
        );
      }
      case "queue":
        return (
          <QueueView
            jobs={queueJobs}
            onRemoveCompleted={() =>
              setQueueJobs((prev) => prev.filter((j) => j.status !== "completed"))
            }
            onClearAll={() => setQueueJobs([])}
          />
        );
      case "history":
        return (
          <HistoryView
            entries={historyEntries}
            onClearHistory={handleClearHistory}
          />
        );
      case "settings":
        return (
          <SettingsView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onClearHistory={handleClearHistory}
          />
        );
    }
  };

  return (
    <div className="h-full w-full flex bg-[#f5f6f8] dark:bg-[#14171c] text-slate-800 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        queueCount={queueJobs.length}
        historyCount={historyEntries.length}
      />

      <div className="flex-1 min-w-0 h-full flex flex-col">
        <Topbar
          title={currentTitle}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          theme={settings.theme}
          onToggleTheme={() =>
            handleUpdateSettings({ theme: settings.theme === "light" ? "dark" : "light" })
          }
          isDesktop={isDesktop}
        />

        <main className="flex-1 overflow-y-auto p-5">{renderContent()}</main>
      </div>
    </div>
  );
}
