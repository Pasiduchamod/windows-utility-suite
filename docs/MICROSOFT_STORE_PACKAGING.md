# Packaging as a User-Ready Windows / Microsoft Store App

End users who download **Utility Suite** from the Microsoft Store or via an installer must **never** run `python`, `npm`, or terminal commands.

## How the Packaged App Works

1. **User launches Utility Suite** from Start Menu / Desktop.
2. **Tauri Desktop Host (`src-tauri/src/lib.rs`)** silently starts the bundled `engine/utility-engine.exe` sidecar with `CREATE_NO_WINDOW`.
3. **Frontend UI** automatically connects to `127.0.0.1:8765` in under 1 second — no setup dialogs, no login, no internet required.
4. **User closes Utility Suite** → Tauri cleanly shuts down the background engine process.

## Building the Standalone Python Engine (`utility-engine.exe`)

```powershell
python -m pip install pyinstaller
python -m PyInstaller --noconfirm --onefile --noconsole `
  --name utility-engine `
  --distpath "src-tauri/resources/engine" `
  "python-backend/local_server.py"
```

This bundles Python, PyMuPDF, pypdf, Pillow, and py7zr into a single self-contained executable — end users do **not** need Python installed.

## Bundling Resources in `src-tauri/tauri.conf.json`

Add `"resources": ["resources/engine/*"]` under `"bundle"` in `src-tauri/tauri.conf.json` so Tauri packages `utility-engine.exe` (and optional portable `ffmpeg.exe`, `ffprobe.exe`, `tesseract.exe`, and `tessdata`) right inside the installer.

## Microsoft Store (MSIX) Submission

1. Install **Visual Studio Build Tools** with **"Desktop development with C++"** (provides `link.exe`).
2. Run `npm run tauri build` to generate the release Windows binary and NSIS/MSI installers.
3. Wrap the release output into a signed **MSIX** package (e.g., via Windows SDK `makeappx.exe` or MSIX Packaging Tool) with your Microsoft Partner Center publisher identity.
4. Note on **LibreOffice**: because LibreOffice is large (~300+ MB), either bundle a trimmed portable copy inside the MSIX or detect/prompt cleanly during first-time setup.
