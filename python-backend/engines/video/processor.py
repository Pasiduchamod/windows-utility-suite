"""Real Video processing engines powered by FFmpeg and FFprobe with live progress."""

from pathlib import Path
from typing import List, Optional
import json
import subprocess
import threading

from core.base import BaseProcessor
from core.binfinder import find_binary, require_binary
from core.models import JobRequest, JobResult, ProgressCallback
from core.registry import register_processor
from core.security import safe_output_path

VIDEO_FORMATS = {"mp4", "mkv", "avi", "mov", "webm", "wmv", "flv", "3gp"}

PRESET_ARGS = {
    "high": ["-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k"],
    "balanced": ["-c:v", "libx264", "-crf", "23", "-preset", "fast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k"],
    "small": ["-c:v", "libx264", "-crf", "29", "-preset", "fast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k"],
    "web": [
        "-c:v", "libx264", "-crf", "23", "-preset", "fast",
        "-movflags", "+faststart", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
    ],
    "mobile": [
        "-c:v", "libx264", "-crf", "24", "-preset", "fast",
        "-vf", "scale='min(1280,iw)':-2", "-movflags", "+faststart",
        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
    ],
}


def _probe_duration(input_path: Path) -> Optional[float]:
    ffprobe = find_binary("ffprobe")
    if not ffprobe:
        return None
    try:
        proc = subprocess.run(
            [ffprobe, "-v", "error", "-show_entries", "format=duration",
             "-of", "default=noprint_wrappers=1:nokey=1", str(input_path)],
            capture_output=True, text=True, shell=False,
        )
        if proc.returncode == 0 and proc.stdout.strip():
            val = float(proc.stdout.strip())
            return val if val > 0 else None
    except Exception:
        return None
    return None


def _run_cmd(args: List[str]) -> subprocess.CompletedProcess:
    proc = subprocess.run(args, capture_output=True, text=True, shell=False)
    if proc.returncode != 0:
        err = (proc.stderr or proc.stdout or "Unknown FFmpeg error").strip()
        raise RuntimeError("\n".join(err.splitlines()[-10:]))
    return proc


def _run_ffmpeg_with_progress(
    args: List[str],
    duration: Optional[float],
    progress: ProgressCallback,
    start_pct: int,
    end_pct: int,
    label: str,
) -> None:
    cmd = [args[0], "-progress", "pipe:1", "-nostats"] + args[1:]
    proc = subprocess.Popen(
        cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, shell=False
    )
    stderr_lines: List[str] = []

    def _drain_stderr() -> None:
        if proc.stderr:
            for sline in proc.stderr:
                stderr_lines.append(sline)
                if len(stderr_lines) > 40:
                    stderr_lines.pop(0)

    stderr_thread = threading.Thread(target=_drain_stderr, daemon=True)
    stderr_thread.start()

    span = max(1, end_pct - start_pct)
    last_pct = start_pct
    if proc.stdout:
        for line in proc.stdout:
            line = line.strip()
            if duration and (line.startswith("out_time_us=") or line.startswith("out_time_ms=")):
                try:
                    us = int(line.split("=", 1)[1])
                    ratio = min(0.99, max(0.0, (us / 1_000_000.0) / duration))
                    pct = start_pct + int(ratio * span)
                    if pct > last_pct:
                        last_pct = pct
                        progress(pct, f"{label} ({pct}%)")
                except ValueError:
                    pass

    stderr_thread.join(timeout=5)
    rc = proc.wait()
    if rc != 0:
        tail = "".join(stderr_lines[-10:]).strip()
        raise RuntimeError(tail or "FFmpeg failed.")


def _codec_args_for_format(fmt: str, preset: str) -> List[str]:
    if fmt == "webm":
        return ["-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "4", "-crf", "32", "-b:v", "0", "-c:a", "libopus", "-b:a", "128k"]
    if fmt == "avi":
        return ["-c:v", "mpeg4", "-q:v", "5", "-pix_fmt", "yuv420p", "-c:a", "libmp3lame", "-b:a", "128k"]
    if fmt == "wmv":
        return ["-c:v", "wmv2", "-q:v", "5", "-c:a", "wmav2", "-b:a", "128k"]
    if fmt == "flv":
        return ["-c:v", "libx264", "-crf", "24", "-preset", "fast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-ar", "44100", "-b:a", "128k"]
    if fmt == "3gp":
        # Universal 3GP compatibility at any input resolution (avoids h263/amrnb EOF failures)
        return [
            "-c:v", "mpeg4", "-q:v", "6", "-pix_fmt", "yuv420p",
            "-vf", "scale='min(640,trunc(iw/2)*2)':-2",
            "-c:a", "aac", "-ar", "44100", "-ac", "2", "-b:a", "64k",
            "-movflags", "+faststart",
        ]
    # mp4, mkv, mov
    return list(PRESET_ARGS.get(preset, PRESET_ARGS["balanced"]))


@register_processor
class ConvertVideoProcessor(BaseProcessor):
    tool_id = "video.convert"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 video file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffmpeg = require_binary("ffmpeg", "FFmpeg")
        fmt = str(request.options.get("format", "mp4")).lower().lstrip(".")
        if fmt not in VIDEO_FORMATS:
            raise ValueError(f"Unsupported video format: {fmt}")
        preset = str(request.options.get("preset", "balanced")).lower()
        fps = str(request.options.get("fps", "")).strip()
        outputs: List[str] = []
        total = len(request.input_files)

        for idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            out_path = safe_output_path(request.output_dir, src.stem, f".{fmt}")
            args = [ffmpeg, "-y", "-i", str(src)]
            args += _codec_args_for_format(fmt, preset)
            if fps:
                args += ["-r", fps]
            args.append(str(out_path))

            start_pct = int((idx - 1) / total * 100)
            end_pct = int(idx / total * 100)
            duration = _probe_duration(src)
            progress(max(1, start_pct), f"Converting {src.name} to {fmt.upper()}")
            _run_ffmpeg_with_progress(args, duration, progress, start_pct, max(start_pct + 1, end_pct - 1), f"Converting {src.name}")
            outputs.append(str(out_path))

        progress(100, "Video conversion complete")
        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class CompressVideoProcessor(BaseProcessor):
    tool_id = "video.compress"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 video file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffmpeg = require_binary("ffmpeg", "FFmpeg")
        crf = max(18, min(38, int(request.options.get("crf", 28))))
        max_height = int(request.options.get("max_height", 720) or 0)
        outputs: List[str] = []
        total = len(request.input_files)

        for idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            out_path = safe_output_path(request.output_dir, f"{src.stem}_compressed", ".mp4")
            args = [ffmpeg, "-y", "-i", str(src)]
            if max_height > 0:
                args += ["-vf", f"scale=-2:'min({max_height},ih)'"]
            args += [
                "-c:v", "libx264", "-crf", str(crf), "-preset", "fast",
                "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                "-c:a", "aac", "-b:a", "112k", str(out_path),
            ]
            start_pct = int((idx - 1) / total * 100)
            end_pct = int(idx / total * 100)
            duration = _probe_duration(src)
            _run_ffmpeg_with_progress(args, duration, progress, start_pct, max(start_pct + 1, end_pct - 1), f"Compressing {src.name}")
            outputs.append(str(out_path))

        progress(100, "Video compression complete")
        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class TrimVideoProcessor(BaseProcessor):
    tool_id = "video.trim"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 video file to trim.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffmpeg = require_binary("ffmpeg", "FFmpeg")
        src = Path(request.input_files[0])
        start = str(request.options.get("start_time", "00:00:00")).strip() or "00:00:00"
        end = str(request.options.get("end_time", "")).strip()
        out_path = safe_output_path(request.output_dir, f"{src.stem}_trimmed", src.suffix or ".mp4")

        args = [ffmpeg, "-y", "-ss", start, "-i", str(src)]
        if end:
            args += ["-to", end]
        args += ["-c", "copy", str(out_path)]
        progress(25, f"Trimming {src.name}")
        try:
            _run_cmd(args)
        except RuntimeError:
            args = [ffmpeg, "-y", "-ss", start, "-i", str(src)]
            if end:
                args += ["-to", end]
            args += ["-c:v", "libx264", "-crf", "23", "-preset", "fast", "-c:a", "aac", str(out_path)]
            _run_ffmpeg_with_progress(args, _probe_duration(src), progress, 25, 98, f"Re-encoding {src.name}")

        progress(100, "Video trimmed")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class JoinVideoProcessor(BaseProcessor):
    tool_id = "video.join"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) < 2:
            raise ValueError("Please select at least 2 videos to join.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffmpeg = require_binary("ffmpeg", "FFmpeg")
        out_path = safe_output_path(request.output_dir, "joined_video", ".mp4")
        list_file = Path(request.output_dir) / "_concat_video.txt"
        lines = [f"file '{Path(p).resolve().as_posix()}'" for p in request.input_files]
        list_file.write_text("\n".join(lines), encoding="utf-8")
        try:
            progress(35, "Joining video clips")
            _run_cmd([ffmpeg, "-y", "-f", "concat", "-safe", "0", "-i", str(list_file), "-c", "copy", str(out_path)])
        finally:
            if list_file.exists():
                list_file.unlink()
        progress(100, "Videos joined")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class TransformVideoProcessor(BaseProcessor):
    tool_id = "video.transform"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 video file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffmpeg = require_binary("ffmpeg", "FFmpeg")
        src = Path(request.input_files[0])
        out_path = safe_output_path(request.output_dir, f"{src.stem}_transformed", ".mp4")
        filters: List[str] = []

        width = int(request.options.get("width", 0) or 0)
        height = int(request.options.get("height", 0) or 0)
        if width > 0 or height > 0:
            w = str(width) if width > 0 else "-2"
            h = str(height) if height > 0 else "-2"
            filters.append(f"scale={w}:{h}")

        rotate = int(request.options.get("rotate", 0) or 0)
        if rotate == 90:
            filters.append("transpose=1")
        elif rotate == 180:
            filters.append("transpose=1,transpose=1")
        elif rotate == 270:
            filters.append("transpose=2")

        if request.options.get("flip_horizontal"):
            filters.append("hflip")
        if request.options.get("flip_vertical"):
            filters.append("vflip")

        args = [ffmpeg, "-y", "-i", str(src)]
        if filters:
            args += ["-vf", ",".join(filters)]
        args += ["-c:v", "libx264", "-crf", "23", "-preset", "fast", "-pix_fmt", "yuv420p", "-c:a", "copy", str(out_path)]
        _run_ffmpeg_with_progress(args, _probe_duration(src), progress, 5, 98, f"Transforming {src.name}")
        progress(100, "Transform complete")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class ExtractAudioProcessor(BaseProcessor):
    tool_id = "video.extract-audio"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 video file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffmpeg = require_binary("ffmpeg", "FFmpeg")
        fmt = str(request.options.get("format", "mp3")).lower().lstrip(".")
        outputs: List[str] = []
        total = len(request.input_files)
        for idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            out_path = safe_output_path(request.output_dir, src.stem, f".{fmt}")
            args = [ffmpeg, "-y", "-i", str(src), "-vn"]
            if fmt == "mp3":
                args += ["-c:a", "libmp3lame", "-b:a", "192k"]
            elif fmt == "wav":
                args += ["-c:a", "pcm_s16le"]
            elif fmt == "flac":
                args += ["-c:a", "flac"]
            elif fmt == "ogg":
                args += ["-c:a", "libvorbis", "-b:a", "192k"]
            elif fmt == "wma":
                args += ["-c:a", "wmav2", "-b:a", "192k"]
            elif fmt == "aiff":
                args += ["-c:a", "pcm_s16be"]
            else:
                args += ["-c:a", "aac", "-b:a", "192k"]
            args.append(str(out_path))
            start_pct = int((idx - 1) / total * 100)
            end_pct = int(idx / total * 100)
            _run_ffmpeg_with_progress(args, _probe_duration(src), progress, start_pct, max(start_pct + 1, end_pct - 1), f"Extracting audio from {src.name}")
            outputs.append(str(out_path))
        progress(100, "Audio extraction complete")
        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class SubtitleVideoProcessor(BaseProcessor):
    tool_id = "video.subtitles"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select a video file (and optional .srt/.ass subtitle file).")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffmpeg = require_binary("ffmpeg", "FFmpeg")
        videos = [Path(p) for p in request.input_files if Path(p).suffix.lower() not in (".srt", ".ass")]
        subs = [Path(p) for p in request.input_files if Path(p).suffix.lower() in (".srt", ".ass")]
        if not videos:
            raise ValueError("Please include at least 1 video file.")

        progress(30, "Processing subtitles")
        if subs:
            out_path = safe_output_path(request.output_dir, f"{videos[0].stem}_subtitled", ".mkv")
            _run_cmd([ffmpeg, "-y", "-i", str(videos[0]), "-i", str(subs[0]), "-c", "copy", str(out_path)])
        else:
            out_path = safe_output_path(request.output_dir, videos[0].stem, ".srt")
            _run_cmd([ffmpeg, "-y", "-i", str(videos[0]), str(out_path)])

        progress(100, "Subtitle operation complete")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class VideoMetadataProcessor(BaseProcessor):
    tool_id = "video.metadata"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 video file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffprobe = require_binary("ffprobe", "FFprobe")
        src = Path(request.input_files[0])
        progress(40, f"Inspecting {src.name}")
        proc = _run_cmd([ffprobe, "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", str(src)])
        out_path = safe_output_path(request.output_dir, f"{src.stem}_metadata", ".json")
        out_path.write_text(json.dumps(json.loads(proc.stdout), indent=2), encoding="utf-8")
        progress(100, "Metadata extracted")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])
