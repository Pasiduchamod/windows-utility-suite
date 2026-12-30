# Development Checklist

## Phase 1 — Architecture & Application Shell (Current)
- [x] Analyze requirements and inspect development environment
- [x] Propose detailed technical architecture (`ARCHITECTURE.md`)
- [x] Create modular folder structure (`src/`, `src-tauri/`, `python-backend/`, `docs/`)
- [x] Document external dependencies and offline setup (`docs/DEPENDENCIES.md`)
- [x] Set up React + TypeScript + Vite + Tailwind CSS project configuration
- [x] Build classic, clean, professional LIGHT UI theme (with optional dark theme toggle)
- [x] Implement left navigation sidebar (all 10 categories)
- [x] Implement top toolbar with instant tool search (`Ctrl+K`)
- [x] Implement Home dashboard with compact tool overview and quick workspace access
- [x] Implement category views and honest `Coming soon` phase badges for unimplemented tools
- [x] Implement file selection (Tauri native dialog + browser fallback) and drag-and-drop zone
- [x] Implement Processing Queue panel foundation, History view foundation, and Settings view
- [x] Implement Rust/Tauri commands for desktop info, file metadata, open file/folder, and dependency detection
- [x] Create Python backend modular skeleton (`BaseProcessor`, registry, models, security helpers)
- [x] Verify frontend TypeScript & production build (`npm run build`) and Python CLI (`--list`)
- [ ] Link Rust/Tauri binary (`cargo check` resolved deps after pinning `cargo-platform@0.3.3`; awaiting MSVC Build Tools `link.exe` on host)

## Phase 2 — Core PDF Tools & Preview
- [ ] PDF.js preview interface with page thumbnails and range selection
- [ ] Merge PDF, Split PDF, Remove/Extract/Reorder/Rotate pages
- [ ] Compress PDF, Repair PDF, OCR PDF (Tesseract)
- [ ] Images to PDF, PDF to JPG, PDF to TXT, PDF to PDF/A
- [ ] Watermark, Page Numbers, Crop, Edit, Form filling
- [ ] Protect, Unlock (authorized), Sign, Permanent Redaction, Compare PDFs

## Phase 3 — Image Tools
- [ ] Format conversions: JPG, PNG, BMP, GIF, TIFF, WebP, HEIC, ICO
- [ ] Compression, resize, crop, rotate, flip, batch processing (Pillow)

## Phase 4 — Audio & Video Tools
- [ ] FFmpeg / FFprobe wrapper with progress parsing
- [ ] Video conversion (MP4, MKV, AVI, MOV, WEBM, WMV, FLV, 3GP) + presets
- [ ] Video trim, split, join, crop, resize, rotate/flip, extract audio, subtitles, metadata
- [ ] Audio conversion (MP3, WAV, FLAC, AAC, OGG, M4A, WMA, AIFF), trim, join, volume, bitrate, metadata

## Phase 5 — Document Tools
- [ ] LibreOffice headless integration
- [ ] DOC/DOCX, XLS/XLSX, PPT/PPTX, HTML ↔ PDF conversions + TXT extraction

## Phase 6 — Archive Tools
- [ ] ZIP create/extract, folder compression
- [ ] RAR and 7Z extraction, selective file extraction

## Phase 7 — Full Queue, History & Settings
- [ ] Live worker pool with configurable concurrency
- [ ] Per-file output settings, cancel/retry/remove, error details
- [ ] Automatic temp file cleanup and persistent history database

## Phase 8 — Testing & Windows Installer
- [ ] Integration testing across all implemented engines
- [ ] Memory and performance optimization for large files
- [ ] Bundle offline dependencies and build Tauri Windows installer (NSIS / MSI)
- [ ] Verify clean offline Windows installation (no internet access)
