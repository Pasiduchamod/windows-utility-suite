"""Security and filename sanitization helpers for local file processing."""

from pathlib import Path
import re

_INVALID_CHARS = re.compile(r'[<>:"/\\|?*\x00-\x1f]')


def sanitize_filename(name: str) -> str:
    cleaned = _INVALID_CHARS.sub("_", name).strip().strip(".")
    return cleaned or "output"


def safe_output_path(output_dir: str, stem: str, suffix: str) -> Path:
    """Return a non-overwriting output path inside output_dir."""
    target_dir = Path(output_dir).expanduser().resolve()
    target_dir.mkdir(parents=True, exist_ok=True)

    safe_stem = sanitize_filename(stem)
    ext = suffix if suffix.startswith(".") else f".{suffix}" if suffix else ""

    candidate = target_dir / f"{safe_stem}{ext}"
    counter = 1
    while candidate.exists():
        candidate = target_dir / f"{safe_stem} ({counter}){ext}"
        counter += 1

    return candidate
