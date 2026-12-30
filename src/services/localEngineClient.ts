import { SelectedFile } from "../types/file";
import { DownloadOutput } from "../types/queue";

const LOCAL_ENGINE_URL = "http://127.0.0.1:8765";

export interface EngineHealth {
  status: string;
  tools: string[];
  engines: Record<string, { name: string; installed: boolean; path: string | null }>;
}

export interface ProcessJobResponse {
  job_id: string;
  status: "processing" | "completed" | "failed";
  progress?: number;
  message?: string;
  downloads?: DownloadOutput[];
  output_count?: number;
  error?: string;
  metadata?: Record<string, unknown>;
}

export async function checkLocalEngineHealth(): Promise<EngineHealth | null> {
  try {
    const res = await fetch(`${LOCAL_ENGINE_URL}/health`, { method: "GET" });
    if (!res.ok) return null;
    return (await res.json()) as EngineHealth;
  } catch {
    return null;
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Failed to read file: ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function runLocalEngineJob(
  toolId: string,
  files: SelectedFile[],
  options: Record<string, unknown>,
  onProgress?: (percent: number, message: string) => void
): Promise<ProcessJobResponse> {
  onProgress?.(2, "Reading selected files…");

  const encodedFiles = await Promise.all(
    files.map(async (f) => {
      if (!f.rawFile) {
        throw new Error(`Missing readable file data for "${f.name}". Please re-select the file.`);
      }
      const data_base64 = await fileToBase64(f.rawFile);
      return { name: f.name, data_base64 };
    })
  );

  onProgress?.(8, "Starting job…");

  const startRes = await fetch(`${LOCAL_ENGINE_URL}/jobs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tool_id: toolId,
      files: encodedFiles,
      options,
    }),
  });

  const started = (await startRes.json()) as ProcessJobResponse;
  if (!startRes.ok || !started.job_id) {
    throw new Error(started.error || "Failed to start processing job.");
  }

  // Poll live backend progress until completed or failed
  while (true) {
    await delay(250);
    const pollRes = await fetch(`${LOCAL_ENGINE_URL}/jobs/${started.job_id}`);
    const state = (await pollRes.json()) as ProcessJobResponse;

    if (!pollRes.ok) {
      throw new Error(state.error || "Lost connection while tracking job progress.");
    }

    const pct = typeof state.progress === "number" ? state.progress : 10;
    onProgress?.(pct, state.message || "Processing…");

    if (state.status === "completed") {
      onProgress?.(100, "Completed");
      return state;
    }

    if (state.status === "failed") {
      throw new Error(state.error || "Processing failed on the local engine.");
    }
  }
}
