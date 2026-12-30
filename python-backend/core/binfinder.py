"""Locates external offline binaries on PATH or standard Windows install locations."""

from pathlib import Path
from typing import Optional
import os
import shutil


def _search_winget_ffmpeg(name: str) -> Optional[str]:
    local_app = os.environ.get("LOCALAPPDATA", "")
    if not local_app:
        return None
    base = Path(local_app) / "Microsoft" / "WinGet" / "Packages"
    if not base.exists():
        return None
    for match in base.glob(f"Gyan.FFmpeg*/**/bin/{name}.exe"):
        if match.is_file():
            return str(match)
    return None


def find_binary(name: str) -> Optional[str]:
    found = shutil.which(name)
    if found:
        return found

    if name in ("ffmpeg", "ffprobe"):
        wg = _search_winget_ffmpeg(name)
        if wg:
            return wg

    candidates = {
        "tesseract": [
            r"C:\Program Files\Tesseract-OCR\tesseract.exe",
            r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
        ],
        "soffice": [
            r"C:\Program Files\LibreOffice\program\soffice.exe",
            r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
        ],
        "7z": [
            r"C:\Program Files\7-Zip\7z.exe",
            r"C:\Program Files (x86)\7-Zip\7z.exe",
        ],
    }

    for candidate in candidates.get(name, []):
        if Path(candidate).is_file():
            return candidate

    return None


def require_binary(name: str, friendly_name: str) -> str:
    path = find_binary(name)
    if not path:
        raise RuntimeError(
            f"{friendly_name} ('{name}') was not found on this machine. "
            f"Install it locally and try again."
        )
    return path
