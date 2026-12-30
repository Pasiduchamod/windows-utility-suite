# Dependencies & Offline Setup

This application is designed to run **completely offline** on Windows. External engines are detected dynamically by the Rust backend and are never assumed to be pre-installed on end-user machines when packaging for Phase 8.

## Current Development Machine Status

| Tool / Runtime | Required For | Phase | Status |
|---|---|---|---|
| Node.js + npm | React/Vite frontend build | Phase 1 | Installed (`v24.21.0`) |
| Rust + Cargo | Tauri v2 desktop host | Phase 1 | Installed (`1.95.0`) — `cargo-platform` pinned to `0.3.3` |
| MSVC Build Tools (`link.exe`) | Linking Tauri Windows binary | Phase 1 | **Not installed yet** (install via Visual Studio Build Tools "Desktop development with C++") |
| Python 3.11+ | Modular processing backend | Phase 1+ | Installed (`3.11.9`) |
| FFmpeg & FFprobe | Video & Audio conversion | Phase 4 | Installed (`9.1` via WinGet) |
| Tesseract OCR | OCR PDF | Phase 2 | Installed (`5.4.0.20240606`) |
| LibreOffice (`soffice`) | Office document conversion | Phase 5 | Installed (`26.8.4.1`) |
| QPDF | PDF linearization / repair / optimize | Phase 2 | Not installed yet (optional — PyMuPDF handles compress/repair/protect) |

## Installing Optional Engines for Development

On Windows (using `winget`), you can install the processing engines locally as you move into Phases 2–5:

```powershell
# Phase 2: PDF optimization & OCR
winget install QPDF.QPDF
winget install UB-Mannheim.TesseractOCR

# Phase 4: Audio & Video
winget install Gyan.FFmpeg

# Phase 5: Document conversion
winget install TheDocumentFoundation.LibreOffice

# Phase 6: Archive extraction (7z CLI)
winget install 7zip.7zip
```

## Python Backend Packages

```powershell
cd "d:\Projects\Utility Suite\python-backend"
python -m pip install -r requirements.txt
```

Packages are added incrementally as each phase is implemented.

## Offline Bundling Plan (Phase 8)

For end-user distribution, the Tauri installer (`src-tauri/tauri.conf.json` -> `bundle.resources`) will bundle:
- Embedded Python runtime (or PyInstaller-compiled backend executable)
- `ffmpeg.exe` & `ffprobe.exe`
- `qpdf.exe`
- Portable Tesseract OCR binaries + English/selected `tessdata`
- Portable 7-Zip (`7z.exe`)
- Clear local installer option/helper for LibreOffice (due to its size)
