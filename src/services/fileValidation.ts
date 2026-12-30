import { FileValidationError, SelectedFile } from "../types/file";

export function getExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  if (idx <= 0 || idx === filename.length - 1) return "";
  return filename.slice(idx).toLowerCase();
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, i);
  return `${value >= 10 || i === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[i]}`;
}

export function validateIncomingFiles(
  incoming: SelectedFile[],
  existing: SelectedFile[],
  acceptedExtensions: string[],
  multiFile: boolean
): { accepted: SelectedFile[]; errors: FileValidationError[] } {
  const errors: FileValidationError[] = [];
  const accepted: SelectedFile[] = [];
  const seenKeys = new Set(existing.map((f) => `${f.path || f.name}::${f.size}`));
  const normalizedExts = acceptedExtensions.map((e) => e.toLowerCase());

  for (const file of incoming) {
    if (!multiFile && existing.length + accepted.length >= 1) {
      errors.push({
        fileName: file.name,
        reason: "This tool accepts a single file at a time.",
      });
      continue;
    }

    if (normalizedExts.length > 0 && !normalizedExts.includes(file.extension.toLowerCase())) {
      errors.push({
        fileName: file.name,
        reason: `Unsupported type (${file.extension || "no extension"}). Allowed: ${normalizedExts.join(", ")}`,
      });
      continue;
    }

    const key = `${file.path || file.name}::${file.size}`;
    if (seenKeys.has(key)) {
      errors.push({
        fileName: file.name,
        reason: "File is already in the list.",
      });
      continue;
    }

    seenKeys.add(key);
    accepted.push(file);
  }

  return { accepted, errors };
}

export function createBrowserSelectedFile(file: File): SelectedFile {
  return {
    id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name,
    path: file.name,
    size: file.size,
    extension: getExtension(file.name),
    lastModified: file.lastModified,
    source: "browser",
    rawFile: file,
  };
}
