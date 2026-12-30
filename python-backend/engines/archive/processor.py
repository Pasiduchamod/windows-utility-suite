"""Real Archive processing engines powered by zipfile and py7zr."""

from pathlib import Path
from typing import List
import zipfile

import py7zr

from core.base import BaseProcessor
from core.models import JobRequest, JobResult, ProgressCallback
from core.registry import register_processor
from core.security import safe_output_path, sanitize_filename


def _is_within_directory(base: Path, target: Path) -> bool:
    try:
        target.resolve().relative_to(base.resolve())
        return True
    except ValueError:
        return False


@register_processor
class CreateZipProcessor(BaseProcessor):
    tool_id = "archive.create-zip"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 file to compress into a ZIP archive.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        archive_name = str(request.options.get("archive_name", "archive")).strip() or "archive"
        level = max(0, min(9, int(request.options.get("compression_level", 6))))
        out_path = safe_output_path(request.output_dir, sanitize_filename(archive_name), ".zip")
        total = len(request.input_files)

        with zipfile.ZipFile(
            str(out_path),
            mode="w",
            compression=zipfile.ZIP_DEFLATED,
            compresslevel=level,
        ) as zf:
            for idx, file_path in enumerate(request.input_files, start=1):
                src = Path(file_path)
                zf.write(str(src), arcname=src.name)
                progress(int(idx / total * 95), f"Added {src.name}")

        progress(100, "ZIP archive created")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class ExtractArchiveProcessor(BaseProcessor):
    tool_id = "archive.extract"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select a ZIP or 7Z archive to extract.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        outputs: List[str] = []
        total = len(request.input_files)

        for idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            ext = src.suffix.lower()
            extract_dir = Path(request.output_dir).resolve() / f"{sanitize_filename(src.stem)}_extracted"
            extract_dir.mkdir(parents=True, exist_ok=True)

            if ext == ".zip":
                with zipfile.ZipFile(str(src), "r") as zf:
                    for member in zf.infolist():
                        target = extract_dir / member.filename
                        if not _is_within_directory(extract_dir, target):
                            raise ValueError(f"Unsafe archive entry blocked: {member.filename}")
                        zf.extract(member, path=str(extract_dir))
            elif ext == ".7z":
                with py7zr.SevenZipFile(str(src), mode="r") as sz:
                    for name in sz.getnames():
                        target = extract_dir / name
                        if not _is_within_directory(extract_dir, target):
                            raise ValueError(f"Unsafe archive entry blocked: {name}")
                    sz.extractall(path=str(extract_dir))
            else:
                raise ValueError(
                    f"Format '{ext}' requires external 7z/unrar binary. ZIP and 7Z work natively."
                )

            # Package extracted output as a downloadable manifest or folder list
            # In desktop mode we return the folder path; for HTTP download we also support listing files
            for item in sorted(extract_dir.rglob("*")):
                if item.is_file():
                    outputs.append(str(item))

            progress(int(idx / total * 100), f"Extracted {src.name}")

        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)
