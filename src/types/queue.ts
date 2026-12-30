export type JobStatus = "pending" | "processing" | "completed" | "failed" | "cancelled";

export interface DownloadOutput {
  name: string;
  size: number;
  url: string;
  file_count?: number;
}

export interface QueueJob {
  id: string;
  toolId: string;
  toolName: string;
  category: string;
  inputFiles: string[];
  outputDir: string;
  status: JobStatus;
  progress: number;
  createdAt: number;
  updatedAt: number;
  error?: string;
  outputFiles?: string[];
  downloads?: DownloadOutput[];
  options?: Record<string, unknown>;
}

export interface HistoryEntry {
  id: string;
  toolId: string;
  toolName: string;
  category: string;
  inputCount: number;
  outputDir: string;
  status: Exclude<JobStatus, "pending" | "processing">;
  finishedAt: number;
  summary: string;
}
