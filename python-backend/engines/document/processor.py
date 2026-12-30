"""Real Document conversion engines powered by LibreOffice headless."""

from pathlib import Path
from typing import List
import subprocess

from core.base import BaseProcessor
from core.binfinder import require_binary
from core.models import JobRequest, JobResult, ProgressCallback
from core.registry import register_processor


def _convert_with_libreoffice(
    input_files: List[str],
    output_dir: str,
    target_format: str,
    progress: ProgressCallback,
) -> List[str]:
    soffice = require_binary("soffice", "LibreOffice")
    out_dir = Path(output_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    outputs: List[str] = []

    for idx, file_path in enumerate(input_files, start=1):
        src = Path(file_path).resolve()
        progress(int((idx - 1) / len(input_files) * 90), f"Converting {src.name} to {target_format.upper()}")
        proc = subprocess.run(
            [soffice, "--headless", "--convert-to", target_format, "--outdir", str(out_dir), str(src)],
            capture_output=True,
            text=True,
            shell=False,
        )
        if proc.returncode != 0:
            raise RuntimeError((proc.stderr or proc.stdout or "LibreOffice conversion failed.").strip())
        expected = out_dir / f"{src.stem}.{target_format.split(':')[0]}"
        if expected.exists():
            outputs.append(str(expected))
        else:
            # Find any newly matching file by stem
            matches = list(out_dir.glob(f"{src.stem}.*"))
            if matches:
                outputs.append(str(matches[0]))

    progress(100, "Document conversion complete")
    return outputs


def _make_office_to_pdf_processor(tid: str):
    @register_processor
    class _OfficeToPdf(BaseProcessor):
        tool_id = tid

        def validate(self, request: JobRequest) -> None:
            if not request.input_files:
                raise ValueError("Please select at least 1 document.")

        def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
            outs = _convert_with_libreoffice(request.input_files, request.output_dir, "pdf", progress)
            return JobResult(job_id=request.job_id, status="completed", outputs=outs)

    return _OfficeToPdf


_make_office_to_pdf_processor("doc.to-pdf")
_make_office_to_pdf_processor("pdf.from-word")
_make_office_to_pdf_processor("pdf.from-ppt")
_make_office_to_pdf_processor("pdf.from-excel")
_make_office_to_pdf_processor("pdf.from-html")


@register_processor
class DocFromPdfProcessor(BaseProcessor):
    tool_id = "doc.from-pdf"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 PDF file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        fmt = str(request.options.get("format", "docx")).lower().lstrip(".")
        outs = _convert_with_libreoffice(request.input_files, request.output_dir, fmt, progress)
        return JobResult(job_id=request.job_id, status="completed", outputs=outs)


@register_processor
class PdfToWordProcessor(BaseProcessor):
    tool_id = "pdf.to-word"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 PDF file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        outs = _convert_with_libreoffice(request.input_files, request.output_dir, "docx", progress)
        return JobResult(job_id=request.job_id, status="completed", outputs=outs)


@register_processor
class PdfToPptProcessor(BaseProcessor):
    tool_id = "pdf.to-ppt"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 PDF file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        outs = _convert_with_libreoffice(request.input_files, request.output_dir, "pptx", progress)
        return JobResult(job_id=request.job_id, status="completed", outputs=outs)


@register_processor
class DocConvertFormatProcessor(BaseProcessor):
    tool_id = "doc.convert-format"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 document.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        fmt = str(request.options.get("format", "docx")).lower().lstrip(".")
        outs = _convert_with_libreoffice(request.input_files, request.output_dir, fmt, progress)
        return JobResult(job_id=request.job_id, status="completed", outputs=outs)
