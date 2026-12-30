# All-in-One Offline Windows Utility Suite — Technical Architecture

## 1. Overview

This application is a fully offline Windows desktop utility suite combining document/PDF manipulation (iLovePDF-style) with media, image, and archive conversion (Format Factory-style). All processing executes strictly locally with zero network calls, zero telemetry, and no mandatory cloud accounts.

```
┌──────────────────────────────────────────────────────────────────────┐
│                     React + TypeScript + Tailwind                    │
│  ┌──────────────┐  ┌─────────────────────────┐  ┌────────────────┐   │
│  │   Sidebar    │  │   Tool / Category View  │  │ Queue / Status │   │
│  │  Navigation  │  │  File Picker & DragDrop │  │   & History    │   │
│  └──────────────┘  └─────────────────────────┘  └────────────────┘   │
│                 ▲              │ Tauri IPC (invoke / events)         │
└─────────────────┼──────────────┼─────────────────────────────────────┘
                  │              ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     Rust / Tauri v2 Desktop Host                     │
│  • Window & OS integration         • Path validation & sanitization  │
│  • Native file/folder dialogs      • Subprocess manager & timeouts   │
│  • Dependency detection            • Safe temp dir & cleanup         │
│  • Concurrency semaphore           • No shell string concatenation   │
└────────────────────────────────┬─────────────────────────────────────┘
                                 │ Structured JSON stdin/stdout (argv)
                                 ▼
┌──────────────────────────────────────────────────────────────────────┐
│                  Python Modular Processing Backend                   │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │            core/base.py  (BaseProcessor interface)             │  │
│  │            core/registry.py  (Tool -> Engine dispatch)         │  │
│  │            core/models.py  (JobRequest, JobResult, Progress)   │  │
│  │            core/security.py  (Path checks, safe naming)        │  │
│  └────────────────────────────────────────────────────────────────┘  │
│   ├── engines/pdf/        (PyMuPDF, pypdf, qpdf, Tesseract OCR)      │
│   ├── engines/image/      (Pillow, pillow-heif)                      │
│   ├── engines/video/      (FFmpeg, FFprobe)                          │
│   ├── engines/audio/      (FFmpeg, FFprobe)                          │
│   ├── engines/document/   (LibreOffice headless, python-docx/etc.)   │
│   └── engines/archive/    (zipfile, py7zr, unrar/7z CLI)             │
└──────────────────────────────────────────────────────────────────────┘
```

## 2. Design Principles

1. **Classic Light Desktop UI**: White and very light grey surfaces, subtle 1px borders, blue primary accent (`#2563EB`), dark grey typography, crisp Lucide icons, compact productivity controls. Optional dark theme toggle in Settings.
2. **Offline-First & Private**: No external API calls, no uploads, no login. Temporary files reside in an application-managed temp folder and are cleaned safely.
3. **Honest Status**: Unimplemented tools are clearly labeled with their planned phase (`Coming soon` / `Phase X`). No fake conversions or placeholder file renames.
4. **Modular Engines**: Every processing engine implements a common `BaseProcessor` contract and emits structured JSON progress/result messages so the queue works identically across PDF, image, audio, video, document, and archive jobs.
5. **Security by Default**:
   - All Rust subprocess invocations pass arguments as arrays (`std::process::Command::args`), never through `cmd.exe /c` or shell interpolation.
   - Input/output paths are canonicalized and validated.
   - Output naming prevents accidental overwriting of source files.
   - Password-protected PDFs are never bypassed without user authorization.
   - Redaction (Phase 2) permanently removes underlying PDF content streams, not just visual overlays.

## 3. Folder Structure

```text
Utility Suite/
├── ARCHITECTURE.md
├── DEVELOPMENT_CHECKLIST.md
├── README.md
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
├── index.html
├── docs/
│   └── DEPENDENCIES.md
├── src/                        # React + TypeScript frontend
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css               # Tailwind + classic Windows light/dark tokens
│   ├── types/
│   │   ├── tool.ts             # Tool, category, phase, and status definitions
│   │   ├── file.ts             # SelectedFile, drag-drop metadata
│   │   ├── queue.ts            # QueueJob, JobStatus, HistoryEntry
│   │   └── settings.ts         # AppSettings, ThemeMode, DependencyStatus
│   ├── data/
│   │   └── toolCatalog.ts      # Complete catalog of tools across all categories
│   ├── services/
│   │   ├── tauriBridge.ts      # Safe wrappers around Tauri commands + browser fallback
│   │   ├── storage.ts          # Local persistence for settings and history
│   │   └── fileValidation.ts   # Extension, size, and duplicate validation helpers
│   ├── hooks/
│   │   └── useAppState.ts      # Navigation, search, theme, files, queue, history
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx
│   │   │   └── Topbar.tsx
│   │   ├── common/
│   │   │   ├── FileDropZone.tsx
│   │   │   ├── FileListTable.tsx
│   │   │   ├── StatusBadge.tsx
│   │   │   └── ToolCard.tsx
│   │   └── views/
│   │       ├── HomeView.tsx
│   │       ├── CategoryView.tsx
│   │       ├── ToolDetailView.tsx
│   │       ├── QueueView.tsx
│   │       ├── HistoryView.tsx
│   │       └── SettingsView.tsx
├── src-tauri/                  # Rust + Tauri v2 desktop host
│   ├── Cargo.toml
│   ├── build.rs
│   ├── tauri.conf.json
│   ├── capabilities/
│   │   └── default.json
│   └── src/
│       ├── main.rs
│       ├── lib.rs
│       ├── commands.rs         # Desktop integration & dependency check commands
│       └── security.rs         # Path validation & filename sanitization
└── python-backend/             # Modular offline processing backend
    ├── main.py                 # CLI entrypoint accepting JSON job payload
    ├── requirements.txt
    ├── core/
    │   ├── __init__.py
    │   ├── base.py             # BaseProcessor abstract contract
    │   ├── models.py           # JobRequest, JobResult, ProgressEvent
    │   ├── registry.py         # Modular processor registry
    │   └── security.py         # Safe path & collision-free output helpers
    └── engines/
        ├── __init__.py
        ├── pdf/
        │   └── __init__.py     # Phase 2
        ├── image/
        │   └── __init__.py     # Phase 3
        ├── video/
        │   └── __init__.py     # Phase 4
        ├── audio/
        │   └── __init__.py     # Phase 4
        ├── document/
        │   └── __init__.py     # Phase 5
        └── archive/
            └── __init__.py     # Phase 6
```

## 4. Processing Contract (Phase 2+)

Every job sent from Tauri to `python-backend/main.py` follows a uniform JSON protocol:

- **Input (stdin or temp JSON file)**:
  ```json
  {
    "job_id": "uuid",
    "tool_id": "pdf.merge",
    "input_files": ["C:\\Users\\...\\a.pdf", "C:\\Users\\...\\b.pdf"],
    "output_dir": "C:\\Users\\...\\Output",
    "options": {}
  }
  ```
- **Output (newline-delimited JSON on stdout)**:
  - Progress event: `{"type": "progress", "job_id": "...", "percent": 45, "message": "Processing page 5 of 11"}`
  - Final result: `{"type": "result", "job_id": "...", "status": "completed", "outputs": ["..."], "error": null}`

This keeps the UI responsive, allows clean cancellation by terminating the child process, and guarantees that one failing job never crashes the desktop shell.
