"""Real Audio processing engines powered by FFmpeg and FFprobe."""

from pathlib import Path
from typing import List
import json
import subprocess

from core.base import BaseProcessor
from core.binfinder import require_binary
from core.models import JobRequest, JobResult, ProgressCallback
from core.registry import register_processor
from core.security import safe_output_path

AUDIO_FORMATS = {"mp3", "wav", "flac", "aac", "ogg", "m4a", "wma", "aiff"}


def _run_cmd(args: List[str]) -> subprocess.CompletedProcess:
    proc = subprocess.run(args, capture_output=True, text=True, shell=False)
    if proc.returncode != 0:
        err = (proc.stderr or proc.stdout or "Unknown FFmpeg error").strip()
        raise RuntimeError("\n".join(err.splitlines()[-10:]))
    return proc


@register_processor
class ConvertAudioProcessor(BaseProcessor):
    tool_id = "audio.convert"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 audio file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffmpeg = require_binary("ffmpeg", "FFmpeg")
        fmt = str(request.options.get("format", "mp3")).lower().lstrip(".")
        if fmt not in AUDIO_FORMATS:
            raise ValueError(f"Unsupported audio format: {fmt}")
        bitrate = str(request.options.get("bitrate", "192k")).strip()
        sample_rate = str(request.options.get("sample_rate", "")).strip()
        channels = str(request.options.get("channels", "")).strip()
        outputs: List[str] = []

        for idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            out_path = safe_output_path(request.output_dir, src.stem, f".{fmt}")
            args = [ffmpeg, "-y", "-i", str(src)]
            if fmt == "mp3":
                args += ["-c:a", "libmp3lame"]
            elif fmt == "wav":
                args += ["-c:a", "pcm_s16le"]
            elif fmt == "flac":
                args += ["-c:a", "flac"]
            elif fmt == "ogg":
                args += ["-c:a", "libvorbis"]
            elif fmt == "wma":
                args += ["-c:a", "wmav2"]
            elif fmt == "aiff":
                args += ["-c:a", "pcm_s16be"]
            elif fmt in ("aac", "m4a"):
                args += ["-c:a", "aac"]
            if fmt in ("mp3", "aac", "m4a", "ogg", "wma") and bitrate:
                args += ["-b:a", bitrate]
            if sample_rate:
                args += ["-ar", sample_rate]
            if channels:
                args += ["-ac", channels]
            args.append(str(out_path))
            progress(int((idx - 1) / len(request.input_files) * 90), f"Converting {src.name}")
            _run_cmd(args)
            outputs.append(str(out_path))

        progress(100, "Audio conversion complete")
        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class CompressAudioProcessor(BaseProcessor):
    tool_id = "audio.compress"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 audio file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffmpeg = require_binary("ffmpeg", "FFmpeg")
        bitrate = str(request.options.get("bitrate", "96k")).strip() or "96k"
        outputs: List[str] = []

        for idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            out_path = safe_output_path(request.output_dir, f"{src.stem}_compressed", ".mp3")
            _run_cmd([ffmpeg, "-y", "-i", str(src), "-c:a", "libmp3lame", "-b:a", bitrate, str(out_path)])
            outputs.append(str(out_path))
            progress(int(idx / len(request.input_files) * 100), f"Compressed {src.name}")

        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class TrimAudioProcessor(BaseProcessor):
    tool_id = "audio.trim"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 audio file to trim.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffmpeg = require_binary("ffmpeg", "FFmpeg")
        src = Path(request.input_files[0])
        start = str(request.options.get("start_time", "00:00:00")).strip() or "00:00:00"
        end = str(request.options.get("end_time", "")).strip()
        out_path = safe_output_path(request.output_dir, f"{src.stem}_trimmed", src.suffix or ".mp3")

        args = [ffmpeg, "-y", "-ss", start, "-i", str(src)]
        if end:
            args += ["-to", end]
        args.append(str(out_path))
        _run_cmd(args)
        progress(100, "Audio trimmed")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class JoinAudioProcessor(BaseProcessor):
    tool_id = "audio.join"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) < 2:
            raise ValueError("Please select at least 2 audio files to join.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffmpeg = require_binary("ffmpeg", "FFmpeg")
        out_path = safe_output_path(request.output_dir, "joined_audio", ".mp3")
        list_file = Path(request.output_dir) / "_concat_audio.txt"
        lines = [f"file '{Path(p).resolve().as_posix()}'" for p in request.input_files]
        list_file.write_text("\n".join(lines), encoding="utf-8")
        try:
            _run_cmd([ffmpeg, "-y", "-f", "concat", "-safe", "0", "-i", str(list_file), "-c:a", "libmp3lame", "-b:a", "192k", str(out_path)])
        finally:
            if list_file.exists():
                list_file.unlink()
        progress(100, "Audio files joined")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])


@register_processor
class VolumeAudioProcessor(BaseProcessor):
    tool_id = "audio.volume"

    def validate(self, request: JobRequest) -> None:
        if not request.input_files:
            raise ValueError("Please select at least 1 audio file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffmpeg = require_binary("ffmpeg", "FFmpeg")
        factor = max(0.1, min(5.0, float(request.options.get("volume", 1.5))))
        outputs: List[str] = []

        for idx, file_path in enumerate(request.input_files, start=1):
            src = Path(file_path)
            out_path = safe_output_path(request.output_dir, f"{src.stem}_volume", src.suffix or ".mp3")
            _run_cmd([ffmpeg, "-y", "-i", str(src), "-filter:a", f"volume={factor}", str(out_path)])
            outputs.append(str(out_path))
            progress(int(idx / len(request.input_files) * 100), f"Adjusted {src.name}")

        return JobResult(job_id=request.job_id, status="completed", outputs=outputs)


@register_processor
class AudioMetadataProcessor(BaseProcessor):
    tool_id = "audio.metadata"

    def validate(self, request: JobRequest) -> None:
        if len(request.input_files) != 1:
            raise ValueError("Please select 1 audio file.")

    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        ffprobe = require_binary("ffprobe", "FFprobe")
        src = Path(request.input_files[0])
        proc = _run_cmd([ffprobe, "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", str(src)])
        out_path = safe_output_path(request.output_dir, f"{src.stem}_metadata", ".json")
        out_path.write_text(json.dumps(json.loads(proc.stdout), indent=2), encoding="utf-8")
        progress(100, "Audio metadata extracted")
        return JobResult(job_id=request.job_id, status="completed", outputs=[str(out_path)])
