export interface SelectedFile {
  id: string;
  name: string;
  path: string;
  size: number;
  extension: string;
  lastModified?: number;
  source: "tauri" | "browser";
  rawFile?: File;
}

export interface FileValidationError {
  fileName: string;
  reason: string;
}
