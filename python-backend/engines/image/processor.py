"""Real Image processing engines powered by Pillow."""

from pathlib import Path
from typing import List

from PIL import Image, ImageOps

from core.base import BaseProcessor
from core.models import JobRequest, JobResult, ProgressCallback
from core.registry import register_processor
from core.security import safe_output_path

FORMAT_MAP = {
    "jpg": ("JPEG", ".jpg"),
    "jpeg": ("JPEG", ".jpg"),
    "png": ("PNG", ".png"),
    "bmp": ("BMP", ".bmp"),
    "gif": ("GIF", ".gif"),
    "tiff": ("TIFF", ".tiff"),
    "tif": ("TIFF", ".tiff"),
    "webp": ("WEBP", ".webp"),
    "ico": ("ICO", ".ico"),
}


def _prepare_mode(img: Image.Image, target_format: str) -> Image.Image:
    if target_format == "JPEG":
        if img.mode in ("RGBA", "LA", "P"):
            bg = Image.new("RGB", img.size, (255, 255, 255))
            if img.mode == "P":
                img = img.convert("RGBA")
            bg.paste(img, mask=img.split()[-1] if "A" in img.getbands() else None)
            return bg
        return img.convert("RGB")
    if target_format == "BMP" and img.mode == "RGBA":
        return img.convert("RGB")
    return img


@register_processor
class ConvertImageProcessor(BaseProcessor):
    tool_id = "image.convert"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 image file.")
        fmt = str(request.options.get("format", "png")).lower()
        if fmt not in FORMAT_MAP:
            raise ValueError(f"Unsupported output format: {fmt}")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        fmt_key = str(request.options.get("format", "png")).lower()
        pil_fmt, ext = FORMAT_MAP[fmt_key]
        quality = max(1, min(100, int(request.options.get("quality", 90))))
        outputs: List[str] = []
        total = len(request.input_files)

        for idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            out_path = safe_output_path(request.output_dir, src.stem, ext)
            with Image.open(str(src)) as raw:
                img = ImageOps.exif_transpose(raw)
                img = _prepare_mode(img, pil_fmt)
                save_kwargs = {}
                if pil_fmt in ("JPEG", "WEBP"):
                    save_kwargs["quality"] = quality
                if pil_fmt == "PNG":
                    save_kwargs["optimize"] = True
                if pil_fmt == "ICO":
                    img.thumbnail((256, 256))
                img.save(str(out_path), format=pil_fmt, **save_kwargs)
            outputs.append(str(out_path))
            progress(int(idx / total * 100), f"Converted {src.name} to {pil_fmt}")

        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class CompressImageProcessor(BaseProcessor):
    tool_id = "image.compress"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 image file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        quality = max(5, min(95, int(request.options.get("quality", 70))))
        outputs: List[str] = []
        total = len(request.input_files)

        for idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            ext = src.suffix.lower() or ".jpg"
            fmt_info = FORMAT_MAP.get(ext.lstrip("."), ("JPEG", ".jpg"))
            pil_fmt, out_ext = fmt_info
            out_path = safe_output_path(request.output_dir, f"{src.stem}_compressed", out_ext)
            with Image.open(str(src)) as raw:
                img = ImageOps.exif_transpose(raw)
                img = _prepare_mode(img, pil_fmt)
                save_kwargs = {"optimize": True}
                if pil_fmt in ("JPEG", "WEBP"):
                    save_kwargs["quality"] = quality
                img.save(str(out_path), format=pil_fmt, **save_kwargs)
            outputs.append(str(out_path))
            progress(int(idx / total * 100), f"Compressed {src.name}")

        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class ResizeImageProcessor(BaseProcessor):
    tool_id = "image.resize"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 image file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        target_w = int(request.options.get("width", 0) or 0)
        target_h = int(request.options.get("height", 0) or 0)
        scale_pct = float(request.options.get("scale_percent", 50) or 50)
        outputs: List[str] = []
        total = len(request.input_files)

        for idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            ext = src.suffix.lower() or ".png"
            pil_fmt, out_ext = FORMAT_MAP.get(ext.lstrip("."), ("PNG", ".png"))
            out_path = safe_output_path(request.output_dir, f"{src.stem}_resized", out_ext)
            with Image.open(str(src)) as raw:
                img = ImageOps.exif_transpose(raw)
                w, h = img.size
                if target_w > 0 and target_h > 0:
                    new_size = (target_w, target_h)
                elif target_w > 0:
                    new_size = (target_w, max(1, int(h * (target_w / w))))
                elif target_h > 0:
                    new_size = (max(1, int(w * (target_h / h))), target_h)
                else:
                    factor = max(0.05, min(5.0, scale_pct / 100.0))
                    new_size = (max(1, int(w * factor)), max(1, int(h * factor)))
                resized = img.resize(new_size, Image.Resampling.LANCZOS)
                resized = _prepare_mode(resized, pil_fmt)
                resized.save(str(out_path), format=pil_fmt)
            outputs.append(str(out_path))
            progress(int(idx / total * 100), f"Resized {src.name}")

        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class CropImageProcessor(BaseProcessor):
    tool_id = "image.crop"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 image file to crop.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        src = Path(request.input_files[0])
        margin_pct = max(0.0, min(45.0, float(request.options.get("margin_percent", 10))))
        ext = src.suffix.lower() or ".png"
        pil_fmt, out_ext = FORMAT_MAP.get(ext.lstrip("."), ("PNG", ".png"))
        out_path = safe_output_path(request.output_dir, f"{src.stem}_cropped", out_ext)

        with Image.open(str(src)) as raw:
            img = ImageOps.exif_transpose(raw)
            w, h = img.size
            dx = int(w * margin_pct / 100.0)
            dy = int(h * margin_pct / 100.0)
            box = (dx, dy, max(dx + 1, w - dx), max(dy + 1, h - dy))
            cropped = img.crop(box)
            cropped = _prepare_mode(cropped, pil_fmt)
            cropped.save(str(out_path), format=pil_fmt)

        progress(100, "Image cropped")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class RotateFlipImageProcessor(BaseProcessor):
    tool_id = "image.rotate-flip"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 image file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        angle = float(request.options.get("angle", 90))
        flip_h = bool(request.options.get("flip_horizontal", False))
        flip_v = bool(request.options.get("flip_vertical", False))
        outputs: List[str] = []
        total = len(request.input_files)

        for idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            ext = src.suffix.lower() or ".png"
            pil_fmt, out_ext = FORMAT_MAP.get(ext.lstrip("."), ("PNG", ".png"))
            out_path = safe_output_path(request.output_dir, f"{src.stem}_transformed", out_ext)
            with Image.open(str(src)) as raw:
                img = ImageOps.exif_transpose(raw)
                if angle % 360 != 0:
                    img = img.rotate(-angle, expand=True)
                if flip_h:
                    img = ImageOps.mirror(img)
                if flip_v:
                    img = ImageOps.flip(img)
                img = _prepare_mode(img, pil_fmt)
                img.save(str(out_path), format=pil_fmt)
            outputs.append(str(out_path))
            progress(int(idx / total * 100), f"Transformed {src.name}")

        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)
