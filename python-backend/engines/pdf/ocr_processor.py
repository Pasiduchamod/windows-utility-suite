"""Real OCR PDF engine powered by PyMuPDF + Tesseract OCR."""

from pathlib import Path
import subprocess
import tempfile

import pymupdf

from core.base import BaseProcessor
from core.binfinder import require_binary
from core.models import JobRequest, JobResult, ProgressCallback
from core.registry import register_processor
from core.security import safe_output_path


@register_processor
class OcrPdfProcessor(BaseProcessor):
    tool_id = "pdf.ocr"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 PDF file to OCR.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        tesseract = require_binary("tesseract", "Tesseract OCR")
        src = Path(request.input_files[0])
        lang = str(request.options.get("lang", "eng")).strip() or "eng"
        out_path = safe_output_path(request.output_dir, f"{src.stem}_ocr", ".pdf")

        merged = pymupdf.open()
        try:
            with tempfile.TemporaryDirectory() as tmp_dir:
                tmp = Path(tmp_dir)
                with pymupdf.open(str(src)) as doc:
                    total = len(doc)
                    for idx, page in enumerate(doc, start=1):
                        progress(int((idx - 1) / max(1, total) * 90), f"OCR page {idx} of {total}")
                        img_path = tmp / f"page_{idx}.png"
                        pdf_base = tmp / f"page_{idx}_ocr"
                        pix = page.get_pixmap(dpi=200)
                        pix.save(str(img_path))

                        proc = subprocess.run(
                            [tesseract, str(img_path), str(pdf_base), "-l", lang, "pdf"],
                            capture_output=True,
                            text=True,
                            shell=False,
                        )
                        if proc.returncode != 0:
                            raise RuntimeError((proc.stderr or proc.stdout or "Tesseract OCR failed").strip())

                        ocr_page_pdf = pdf_base.with_suffix(".pdf")
                        with pymupdf.open(str(ocr_page_pdf)) as sp:
                            merged.insert_pdf(sp)

            merged.save(str(out_path), deflate=True, garbage=3)
        finally:
            merged.close()

        progress(100, "Searchable OCR PDF complete")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])
