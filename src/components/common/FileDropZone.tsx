import React, { useRef, useState } from "react";
import { AlertCircle, FolderPlus, Upload } from "lucide-react";
import { FileValidationError, SelectedFile } from "../../types/file";
import {
  createBrowserSelectedFile,
  validateIncomingFiles,
} from "../../services/fileValidation";
import { pickFilesNative } from "../../services/tauriBridge";

interface FileDropZoneProps {
  existingFiles: SelectedFile[];
  acceptedExtensions: string[];
  multiFile: boolean;
  onFilesAdded: (files: SelectedFile[]) => void;
  compact?: boolean;
}

export function FileDropZone({
  existingFiles,
  acceptedExtensions,
  multiFile,
  onFilesAdded,
  compact = false,
}: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errors, setErrors] = useState<FileValidationError[]>([]);

  const processIncoming = (incoming: SelectedFile[]) => {
    const { accepted, errors: validationErrors } = validateIncomingFiles(
      incoming,
      existingFiles,
      acceptedExtensions,
      multiFile
    );
    setErrors(validationErrors);
    if (accepted.length > 0) {
      onFilesAdded(accepted);
    }
  };

  const handleBrowse = async () => {
    setErrors([]);
    const nativeFiles = await pickFilesNative(acceptedExtensions, multiFile);
    if (nativeFiles !== null) {
      if (nativeFiles.length > 0) {
        processIncoming(nativeFiles);
      }
      return;
    }
    inputRef.current?.click();
  };

  const handleBrowserInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list || list.length === 0) return;
    const incoming = Array.from(list).map(createBrowserSelectedFile);
    processIncoming(incoming);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const dropped = Array.from(e.dataTransfer.files);
    if (dropped.length === 0) return;
    const incoming = dropped.map(createBrowserSelectedFile);
    processIncoming(incoming);
  };

  const acceptAttr = acceptedExtensions.length > 0 ? acceptedExtensions.join(",") : undefined;

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
        }}
        onDrop={handleDrop}
        className={`rounded-md border border-dashed transition-colors ${
          isDragging
            ? "border-accent-500 bg-accent-50 dark:bg-accent-950/30"
            : "border-[#cfd4dc] dark:border-[#3c4352] bg-[#fafbfc] dark:bg-[#191d23]"
        } ${compact ? "px-4 py-4" : "px-6 py-7"}`}
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          multiple={multiFile}
          accept={acceptAttr}
          onChange={handleBrowserInputChange}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded border border-[#e2e5ea] dark:border-[#323946] bg-white dark:bg-[#222730] flex items-center justify-center text-accent-600 dark:text-accent-400 shrink-0">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[13px] font-medium text-slate-800 dark:text-slate-100">
                {isDragging
                  ? "Release files to add them"
                  : multiFile
                  ? "Drag and drop files here, or browse from your computer"
                  : "Drag and drop a file here, or browse from your computer"}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {acceptedExtensions.length > 0
                  ? `Accepted: ${acceptedExtensions.join(", ")}`
                  : "Accepted: Any file type"}
                {" · "}Files stay 100% local on your machine.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleBrowse}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-accent-600 bg-accent-600 text-white hover:bg-accent-700 transition-colors shrink-0"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            Select {multiFile ? "Files" : "File"}
          </button>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="rounded-md border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 space-y-1">
          {errors.map((err, i) => (
            <div key={`${err.fileName}-${i}`} className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>
                <strong>{err.fileName}:</strong> {err.reason}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
