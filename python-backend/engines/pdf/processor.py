"""Real PDF processing engines powered by PyMuPDF (fitz), pypdf, and Pillow."""

from pathlib import Path
from typing import List, Set
import difflib
import zipfile

import fitz  # PyMuPDF
from PIL import Image
from pypdf import PdfReader, PdfWriter

from core.base import BaseProcessor
from core.models import JobRequest, JobResult, ProgressCallback
from core.registry import register_processor
from core.security import safe_output_path, sanitize_filename


def parse_page_ranges(spec: str, max_pages: int) -> List[int]:
    """Parse 1-indexed page ranges like '1-3, 5, 8-10' into sorted unique 0-indexed indices."""
    spec = (spec or "").strip()
    if not spec:
        return list(range(max_pages))

    indices: List[int] = []
    seen: Set[int] = set()
    for part in spec.split(","):
        token = part.strip()
        if not token:
            continue
        if "-" in token:
            pieces = token.split("-", 1)
            start = int(pieces[0].strip())
            end = int(pieces[1].strip())
            if start < 1 or end < 1 or start > end:
                raise ValueError(f"Invalid page range: '{token}'")
            for p in range(start, min(end, max_pages) + 1):
                idx = p - 1
                if idx not in seen:
                    seen.add(idx)
                    indices.append(idx)
        else:
            p = int(token)
            if p < 1 or p > max_pages:
                raise ValueError(f"Page {p} is out of range (1–{max_pages}).")
            idx = p - 1
            if idx not in seen:
                seen.add(idx)
                indices.append(idx)

    if not indices:
        raise ValueError("No valid pages selected.")
    return indices


def parse_page_order(spec: str, max_pages: int) -> List[int]:
    """Parse explicit 1-indexed page ordering like '3,1,2' into 0-indexed list."""
    spec = (spec or "").strip()
    if not spec:
        return list(range(max_pages))
    order: List[int] = []
    for token in spec.split(","):
        p = int(token.strip())
        if p < 1 or p > max_pages:
            raise ValueError(f"Page {p} is out of range (1–{max_pages}).")
        order.append(p - 1)
    if not order:
        raise ValueError("Page order cannot be empty.")
    return order


@register_processor
class MergePdfProcessor(BaseProcessor):
    tool_id = "pdf.merge"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) < 2:
            raise ValueError("Please select at least 2 PDF files to merge.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        out_path = safe_output_path(request.output_dir, "merged", ".pdf")
        merged = fitz.open()
        total = len(request.input_files)
        try:
            for idx, file_path in enumerate(request.input_files, start=1):
                progress(int((idx - 1) / total * 90), f"Merging file {idx} of {total}")
                with fitz.open(file_path) as doc:
                    merged.insert_pdf(doc)
            merged.save(str(out_path), deflate=True, garbage=3)
        finally:
            merged.close()
        progress(100, "Merge complete")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class SplitPdfProcessor(BaseProcessor):
    tool_id = "pdf.split"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select exactly 1 PDF file to split.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        src = Path(request.input_files[0])
        page_range = str(request.options.get("pages", "")).strip()
        with fitz.open(str(src)) as doc:
            total = len(doc)
            if total == 0:
                raise ValueError("PDF has no pages.")
            if page_range:
                indices = parse_page_ranges(page_range, total)
                out_pdf = safe_output_path(request.output_dir, f"{src.stem}_split", ".pdf")
                out_doc = fitz.open()
                for i, p_idx in enumerate(indices, start=1):
                    out_doc.insert_pdf(doc, from_page=p_idx, to_page=p_idx)
                    progress(int(i / len(indices) * 95), f"Extracting page {p_idx + 1}")
                out_doc.save(str(out_pdf), deflate=True)
                out_doc.close()
                progress(100, "Split complete")
                return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_pdf)])

            # Split into individual single-page PDFs bundled in a ZIP
            zip_path = safe_output_path(request.output_dir, f"{src.stem}_pages", ".zip")
            with zipfile.ZipFile(str(zip_path), "w", compression=zipfile.ZIP_DEFLATED) as zf:
                for p_idx in range(total):
                    single = fitz.open()
                    single.insert_pdf(doc, from_page=p_idx, to_page=p_idx)
                    data = single.tobytes(deflate=True)
                    single.close()
                    zf.writestr(f"{sanitize_filename(src.stem)}_page_{p_idx + 1:03d}.pdf", data)
                    progress(int((p_idx + 1) / total * 95), f"Split page {p_idx + 1} of {total}")
            progress(100, f"Split into {total} PDF pages")
            return JobResult(job_id=request.job_id, status="completed", outputs=[str(zip_path)])


@register_processor
class RemovePagesProcessor(BaseProcessor):
    tool_id = "pdf.remove-pages"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 PDF file.")
        if not str(request.options.get("pages", "")).strip():
            raise ValueError("Specify pages to remove (e.g. '2, 4-5').")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        src = Path(request.input_files[0])
        spec = str(request.options.get("pages", ""))
        out_path = safe_output_path(request.output_dir, f"{src.stem}_removed", ".pdf")
        with fitz.open(str(src)) as doc:
            to_remove = set(parse_page_ranges(spec, len(doc)))
            keep = [i for i in range(len(doc)) if i not in to_remove]
            if not keep:
                raise ValueError("Cannot remove all pages from a PDF.")
            doc.select(keep)
            progress(80, f"Removed {len(to_remove)} page(s)")
            doc.save(str(out_path), deflate=True, garbage=3)
        progress(100, "Done")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class ExtractPagesProcessor(BaseProcessor):
    tool_id = "pdf.extract-pages"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 PDF file.")
        if not str(request.options.get("pages", "")).strip():
            raise ValueError("Specify pages to extract (e.g. '1, 3-4').")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        src = Path(request.input_files[0])
        spec = str(request.options.get("pages", ""))
        out_path = safe_output_path(request.output_dir, f"{src.stem}_extracted", ".pdf")
        with fitz.open(str(src)) as doc:
            keep = parse_page_ranges(spec, len(doc))
            out_doc = fitz.open()
            for i, idx in enumerate(keep, start=1):
                out_doc.insert_pdf(doc, from_page=idx, to_page=idx)
                progress(int(i / len(keep) * 90), f"Extracting page {idx + 1}")
            out_doc.save(str(out_path), deflate=True, garbage=3)
            out_doc.close()
        progress(100, "Done")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class ReorderPagesProcessor(BaseProcessor):
    tool_id = "pdf.reorder-pages"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 PDF file.")
        if not str(request.options.get("pages", "")).strip():
            raise ValueError("Specify desired page order (e.g. '3, 1, 2').")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        src = Path(request.input_files[0])
        spec = str(request.options.get("pages", ""))
        out_path = safe_output_path(request.output_dir, f"{src.stem}_reordered", ".pdf")
        with fitz.open(str(src)) as doc:
            order = parse_page_order(spec, len(doc))
            out_doc = fitz.open()
            for i, idx in enumerate(order, start=1):
                out_doc.insert_pdf(doc, from_page=idx, to_page=idx)
                progress(int(i / len(order) * 90), f"Placing page {idx + 1}")
            out_doc.save(str(out_path), deflate=True, garbage=3)
            out_doc.close()
        progress(100, "Reorder complete")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class RotatePdfProcessor(BaseProcessor):
    tool_id = "pdf.rotate"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 PDF file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        angle = int(request.options.get("angle", 90)) % 360
        page_spec = str(request.options.get("pages", "")).strip()
        outputs: List[str] = []
        total = len(request.input_files)

        for f_idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            out_path = safe_output_path(request.output_dir, f"{src.stem}_rotated", ".pdf")
            with fitz.open(str(src)) as doc:
                targets = parse_page_ranges(page_spec, len(doc)) if page_spec else list(range(len(doc)))
                for p_idx in targets:
                    page = doc[p_idx]
                    page.set_rotation((page.rotation + angle) % 360)
                doc.save(str(out_path), deflate=True)
            outputs.append(str(out_path))
            progress(int(f_idx / total * 100), f"Rotated {src.name}")

        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class CompressPdfProcessor(BaseProcessor):
    tool_id = "pdf.compress"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 PDF file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        level = str(request.options.get("compression", "balanced")).lower()
        outputs: List[str] = []
        total = len(request.input_files)

        for f_idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            out_path = safe_output_path(request.output_dir, f"{src.stem}_compressed", ".pdf")
            base_pct = int((f_idx - 1) / total * 100)
            progress(max(5, base_pct + 10), f"Compressing {src.name} ({level})")
            with fitz.open(str(src)) as doc:
                if level == "high":
                    # Re-compress embedded images for genuine size reduction without deprecated linearization
                    try:
                        doc.rewrite_images(
                            dpi_threshold=150,
                            dpi_target=110,
                            quality=60,
                            lossy=True,
                            lossless=True,
                            bitonal=False,
                        )
                    except Exception:
                        pass
                progress(min(90, base_pct + int(75 / total)), f"Saving {src.name}")
                doc.save(
                    str(out_path),
                    garbage=4,
                    deflate=True,
                    deflate_images=True,
                    deflate_fonts=True,
                    clean=True,
                )
            outputs.append(str(out_path))
        progress(100, "Compression complete")
        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class RepairPdfProcessor(BaseProcessor):
    tool_id = "pdf.repair"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 PDF file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        outputs: List[str] = []
        total = len(request.input_files)
        for f_idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            out_path = safe_output_path(request.output_dir, f"{src.stem}_repaired", ".pdf")
            progress(int((f_idx - 1) / total * 90), f"Rebuilding {src.name}")
            with fitz.open(str(src)) as doc:
                doc.save(str(out_path), garbage=4, clean=True, deflate=True)
            outputs.append(str(out_path))
        progress(100, "Repair complete")
        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


def _images_to_pdf(request: JobRequest, progress: ProgressCallback, default_name: str) -> JobResult:
    out_path = safe_output_path(request.output_dir, default_name, ".pdf")
    pil_images: List[Image.Image] = []
    total = len(request.input_files)
    try:
        for idx, file_path in enumerate(request.input_files, start=1):
            progress(int(idx / total * 80), f"Loading image {idx} of {total}")
            img = Image.open(file_path)
            if img.mode in ("RGBA", "LA", "P"):
                bg = Image.new("RGB", img.size, (255, 255, 255))
                if img.mode == "P":
                    img = img.convert("RGBA")
                bg.paste(img, mask=img.split()[-1] if "A" in img.getbands() else None)
                pil_images.append(bg)
            else:
                pil_images.append(img.convert("RGB"))

        first, rest = pil_images[0], pil_images[1:]
        first.save(str(out_path), "PDF", resolution=150.0, save_all=True, append_images=rest)
    finally:
        for im in pil_images:
            im.close()
    progress(100, "Created PDF from images")
    return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class JpgToPdfProcessor(BaseProcessor):
    tool_id = "pdf.from-jpg"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 image file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        return _images_to_pdf(request, progress, "images_to_pdf")


@register_processor
class ScanToPdfProcessor(BaseProcessor):
    tool_id = "pdf.scan-to-pdf"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 scanned image.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        return _images_to_pdf(request, progress, "scanned_document")


@register_processor
class PdfToJpgProcessor(BaseProcessor):
    tool_id = "pdf.to-jpg"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 PDF file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        dpi = int(request.options.get("dpi", 150))
        dpi = max(72, min(400, dpi))
        outputs: List[str] = []

        for file_path in request.input_files:
            src = Path(file_path)
            with fitz.open(str(src)) as doc:
                total_pages = len(doc)
                if total_pages == 1:
                    out_img = safe_output_path(request.output_dir, f"{src.stem}_page_1", ".jpg")
                    pix = doc[0].get_pixmap(dpi=dpi)
                    pix.save(str(out_img), output="jpeg")
                    outputs.append(str(out_img))
                else:
                    zip_path = safe_output_path(request.output_dir, f"{src.stem}_jpg_pages", ".zip")
                    with zipfile.ZipFile(str(zip_path), "w", compression=zipfile.ZIP_DEFLATED) as zf:
                        for i, page in enumerate(doc, start=1):
                            pix = page.get_pixmap(dpi=dpi)
                            zf.writestr(f"{sanitize_filename(src.stem)}_page_{i:03d}.jpg", pix.tobytes("jpeg"))
                            progress(int(i / total_pages * 95), f"Rendered page {i} of {total_pages}")
                    outputs.append(str(zip_path))

        progress(100, "Rendered PDF pages to JPG")
        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class PdfToTxtProcessor(BaseProcessor):
    tool_id = "pdf.to-txt"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 PDF file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        outputs: List[str] = []
        for idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            out_txt = safe_output_path(request.output_dir, src.stem, ".txt")
            chunks: List[str] = []
            with fitz.open(str(src)) as doc:
                for p_i, page in enumerate(doc, start=1):
                    chunks.append(f"--- Page {p_i} ---\n{page.get_text('text')}")
            out_txt.write_text("\n\n".join(chunks), encoding="utf-8")
            outputs.append(str(out_txt))
            progress(int(idx / len(request.input_files) * 100), f"Extracted text from {src.name}")

        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class PageNumbersProcessor(BaseProcessor):
    tool_id = "pdf.page-numbers"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 PDF file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        src = Path(request.input_files[0])
        position = str(request.options.get("position", "bottom-center"))
        font_size = float(request.options.get("font_size", 11))
        start_num = int(request.options.get("start_number", 1))
        out_path = safe_output_path(request.output_dir, f"{src.stem}_numbered", ".pdf")

        with fitz.open(str(src)) as doc:
            total = len(doc)
            for idx, page in enumerate(doc):
                rect = page.rect
                label = f"{start_num + idx}"
                margin = 28
                if position == "bottom-right":
                    x = rect.width - margin - 20
                    y = rect.height - margin
                elif position == "bottom-left":
                    x = margin
                    y = rect.height - margin
                elif position == "top-right":
                    x = rect.width - margin - 20
                    y = margin
                else:
                    x = rect.width / 2 - 6
                    y = rect.height - margin
                page.insert_text((x, y), label, fontsize=font_size, color=(0.2, 0.2, 0.2))
                progress(int((idx + 1) / total * 95), f"Numbered page {idx + 1} of {total}")
            doc.save(str(out_path), deflate=True)

        progress(100, "Page numbers added")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class WatermarkProcessor(BaseProcessor):
    tool_id = "pdf.watermark"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 PDF file.")
        if not str(request.options.get("text", "")).strip():
            raise ValueError("Please enter watermark text.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        text = str(request.options.get("text", "CONFIDENTIAL")).strip()
        font_size = float(request.options.get("font_size", 42))
        opacity = max(0.05, min(1.0, float(request.options.get("opacity", 0.25))))
        outputs: List[str] = []

        for f_idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            out_path = safe_output_path(request.output_dir, f"{src.stem}_watermarked", ".pdf")
            with fitz.open(str(src)) as doc:
                for page in doc:
                    rect = page.rect
                    center = fitz.Point(rect.width / 2, rect.height / 2)
                    tw = fitz.TextWriter(rect)
                    font = fitz.Font("helv")
                    text_width = font.text_length(text, fontsize=font_size)
                    tw.append(
                        fitz.Point(center.x - text_width / 2, center.y),
                        text,
                        font=font,
                        fontsize=font_size,
                    )
                    tw.write_text(
                        page,
                        color=(0.35, 0.35, 0.35),
                        opacity=opacity,
                        morph=(center, fitz.Matrix(-40)),
                    )
                doc.save(str(out_path), deflate=True)
            outputs.append(str(out_path))
            progress(int(f_idx / len(request.input_files) * 100), f"Watermarked {src.name}")

        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class CropPdfProcessor(BaseProcessor):
    tool_id = "pdf.crop"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 PDF file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        src = Path(request.input_files[0])
        margin = max(0.0, float(request.options.get("margin", 36)))
        out_path = safe_output_path(request.output_dir, f"{src.stem}_cropped", ".pdf")

        with fitz.open(str(src)) as doc:
            for page in doc:
                r = page.rect
                if r.width > margin * 2 + 20 and r.height > margin * 2 + 20:
                    page.set_cropbox(fitz.Rect(r.x0 + margin, r.y0 + margin, r.x1 - margin, r.y1 - margin))
            doc.save(str(out_path), deflate=True)

        progress(100, "Cropped PDF margins")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class ProtectPdfProcessor(BaseProcessor):
    tool_id = "pdf.protect"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 PDF file.")
        if not str(request.options.get("password", "")):
            raise ValueError("Please enter a password to protect the PDF.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        password = str(request.options.get("password", ""))
        outputs: List[str] = []

        for f_idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            out_path = safe_output_path(request.output_dir, f"{src.stem}_protected", ".pdf")
            reader = PdfReader(str(src))
            writer = PdfWriter()
            for page in reader.pages:
                writer.add_page(page)
            writer.encrypt(password)
            with open(str(out_path), "wb") as fh:
                writer.write(fh)
            outputs.append(str(out_path))
            progress(int(f_idx / len(request.input_files) * 100), f"Encrypted {src.name}")

        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class UnlockPdfProcessor(BaseProcessor):
    tool_id = "pdf.unlock"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 encrypted PDF file.")
        if not str(request.options.get("password", "")):
            raise ValueError("Please provide the authorized password to unlock this PDF.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        src = Path(request.input_files[0])
        password = str(request.options.get("password", ""))
        out_path = safe_output_path(request.output_dir, f"{src.stem}_unlocked", ".pdf")

        reader = PdfReader(str(src))
        if reader.is_encrypted:
            result = reader.decrypt(password)
            if result == 0:
                raise ValueError("Incorrect password. Unable to unlock PDF.")

        writer = PdfWriter()
        for page in reader.pages:
            writer.add_page(page)
        with open(str(out_path), "wb") as fh:
            writer.write(fh)

        progress(100, "Unlocked PDF")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class RedactPdfProcessor(BaseProcessor):
    tool_id = "pdf.redact"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 PDF file.")
        if not str(request.options.get("search_text", "")).strip():
            raise ValueError("Enter the exact text you want permanently redacted.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        src = Path(request.input_files[0])
        target_text = str(request.options.get("search_text", "")).strip()
        out_path = safe_output_path(request.output_dir, f"{src.stem}_redacted", ".pdf")
        redaction_count = 0

        with fitz.open(str(src)) as doc:
            for idx, page in enumerate(doc, start=1):
                rects = page.search_for(target_text)
                for rect in rects:
                    page.add_redact_annot(rect, fill=(0, 0, 0))
                    redaction_count += 1
                if rects:
                    page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_REMOVE)
                progress(int(idx / len(doc) * 90), f"Scanning page {idx} of {len(doc)}")
            doc.save(str(out_path), garbage=4, deflate=True, clean=True)

        progress(100, f"Permanently redacted {redaction_count} match(es)")
        return JobResult(
            job_id=request.job_id,
            status="completed",
            outputs=[str(out_path)],
            metadata={"redactions": redaction_count},
        )


@register_processor
class ComparePdfProcessor(BaseProcessor):
    tool_id = "pdf.compare"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 2:
            raise ValueError("Please select exactly 2 PDF files to compare.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        a_path = Path(request.input_files[0])
        b_path = Path(request.input_files[1])
        progress(20, f"Reading {a_path.name}")
        with fitz.open(str(a_path)) as doc_a:
            text_a = "\n".join(page.get_text("text") for page in doc_a).splitlines()
        progress(55, f"Reading {b_path.name}")
        with fitz.open(str(b_path)) as doc_b:
            text_b = "\n".join(page.get_text("text") for page in doc_b).splitlines()

        diff = list(
            difflib.unified_diff(
                text_a,
                text_b,
                fromfile=a_path.name,
                tofile=b_path.name,
                lineterm="",
            )
        )
        out_path = safe_output_path(request.output_dir, "pdf_comparison_diff", ".txt")
        content = "\n".join(diff) if diff else "No text differences found between the two PDFs."
        out_path.write_text(content, encoding="utf-8")
        progress(100, "Comparison report generated")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])
