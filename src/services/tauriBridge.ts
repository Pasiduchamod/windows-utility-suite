import { SelectedFile } from "../types/file";
import { DependencyInfo, SystemPaths } from "../types/settings";
import { getExtension } from "./fileValidation";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

interface TauriFileMetadata {
  name: string;
  path: string;
  size: number;
  extension: string;
  last_modified_ms: number | null;
}

export async function pickFilesNative(
  acceptedExtensions: string[],
  multiple: boolean
): Promise<SelectedFile[] | null> {
  if (!isTauriRuntime()) return null;

  try {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const { invoke } = await import("@tauri-apps/api/core");

    const filterExts = acceptedExtensions.map((e) => e.replace(/^\./, "")).filter(Boolean);
    const result = await open({
      multiple,
      directory: false,
      filters:
        filterExts.length > 0
          ? [{ name: "Supported files", extensions: filterExts }]
          : undefined,
    });

    if (!result) return [];
    const paths = Array.isArray(result) ? result : [result];
    const metas = await invoke<TauriFileMetadata[]>("inspect_files", { paths });
    return metas.map((m) => ({
      id: `${m.path}-${m.size}-${Math.random().toString(36).slice(2, 8)}`,
      name: m.name,
      path: m.path,
      size: m.size,
      extension: m.extension || getExtension(m.name),
      lastModified: m.last_modified_ms ?? undefined,
      source: "tauri" as const,
    }));
  } catch (err) {
    console.warn("Native file dialog unavailable:", err);
    return null;
  }
}

export async function pickDirectoryNative(): Promise<string | null> {
  if (!isTauriRuntime()) return null;

  try {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const result = await open({
      directory: true,
      multiple: false,
    });
    return typeof result === "string" ? result : null;
  } catch (err) {
    console.warn("Native folder dialog unavailable:", err);
    return null;
  }
}

export async function getSystemPaths(): Promise<SystemPaths> {
  if (!isTauriRuntime()) {
    return {
      defaultOutputDir: "Desktop preview — select folder in Tauri app",
      tempDir: "Managed by Tauri desktop host",
      appDataDir: "Local browser storage (preview mode)",
    };
  }

  const { invoke } = await import("@tauri-apps/api/core");
  const raw = await invoke<{
    temp_dir: string;
    default_output_dir: string;
    app_data_dir: string;
  }>("get_system_paths");

  return {
    tempDir: raw.temp_dir,
    defaultOutputDir: raw.default_output_dir,
    appDataDir: raw.app_data_dir,
  };
}

export async function checkLocalDependencies(): Promise<DependencyInfo[]> {
  if (!isTauriRuntime()) {
    return [
      {
        id: "python",
        name: "Python Runtime",
        command: "python",
        purpose: "Backend processing engine runner",
        installed: false,
        version: "Run in Tauri desktop app to detect",
        path: null,
      },
      {
        id: "qpdf",
        name: "QPDF",
        command: "qpdf",
        purpose: "PDF compression, repair & security (Phase 2)",
        installed: false,
        version: "Run in Tauri desktop app to detect",
        path: null,
      },
      {
        id: "tesseract",
        name: "Tesseract OCR",
        command: "tesseract",
        purpose: "Searchable PDF OCR (Phase 2)",
        installed: false,
        version: "Run in Tauri desktop app to detect",
        path: null,
      },
      {
        id: "ffmpeg",
        name: "FFmpeg",
        command: "ffmpeg",
        purpose: "Video & audio conversion (Phase 4)",
        installed: false,
        version: "Run in Tauri desktop app to detect",
        path: null,
      },
      {
        id: "ffprobe",
        name: "FFprobe",
        command: "ffprobe",
        purpose: "Video & audio metadata inspection (Phase 4)",
        installed: false,
        version: "Run in Tauri desktop app to detect",
        path: null,
      },
      {
        id: "soffice",
        name: "LibreOffice",
        command: "soffice",
        purpose: "Office document conversion (Phase 5)",
        installed: false,
        version: "Run in Tauri desktop app to detect",
        path: null,
      },
      {
        id: "7z",
        name: "7-Zip CLI",
        command: "7z",
        purpose: "7Z & RAR extraction (Phase 6)",
        installed: false,
        version: "Run in Tauri desktop app to detect",
        path: null,
      },
    ];
  }

  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<DependencyInfo[]>("check_dependencies");
}

export async function openPathNative(path: string): Promise<void> {
  if (!isTauriRuntime() || !path) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("open_path_in_shell", { targetPath: path });
}
