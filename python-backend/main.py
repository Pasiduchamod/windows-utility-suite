"""CLI entrypoint for executing a single JSON processing job locally."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

# Register all built-in processing engines
from engines.pdf import processor as _pdf_processor  # noqa: F401,E402
from engines.pdf import ocr_processor as _ocr_processor  # noqa: F401,E402
from engines.image import processor as _image_processor  # noqa: F401,E402
from engines.video import processor as _video_processor  # noqa: F401,E402
from engines.audio import processor as _audio_processor  # noqa: F401,E402
from engines.document import processor as _document_processor  # noqa: F401,E402
from engines.archive import processor as _archive_processor  # noqa: F401,E402

from core.models import JobRequest, JobResult  # noqa: E402
from core.registry import get_processor, list_registered_tools  # noqa: E402


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def main() -> int:
    if len(sys.argv) >= 2 and sys.argv[1] == "--list":
        emit({"type": "tools", "tools": list_registered_tools()})
        return 0

    raw = sys.stdin.read().strip()
    if not raw:
        emit({"type": "result", "job_id": "", "status": "failed", "outputs": [], "error": "Empty job payload."})
        return 1

    try:
        data = json.loads(raw)
        req = JobRequest(
            job_id=str(data.get("job_id", "")),
            tool_id=str(data.get("tool_id", "")),
            input_files=[str(p) for p in data.get("input_files", [])],
            output_dir=str(data.get("output_dir", "")),
            options=dict(data.get("options", {})),
        )
    except Exception as exc:
        emit({"type": "result", "job_id": "", "status": "failed", "outputs": [], "error": f"Invalid job JSON: {exc}"})
        return 1

    try:
        processor = get_processor(req.tool_id)
        processor.validate(req)

        def on_progress(percent: int, message: str) -> None:
            emit({"type": "progress", "job_id": req.job_id, "percent": int(percent), "message": message})

        result: JobResult = processor.run(req, on_progress)
        emit(
            {
                "type": "result",
                "job_id": result.job_id,
                "status": result.status,
                "outputs": result.outputs,
                "error": result.error,
                "metadata": result.metadata,
            }
        )
        return 0 if result.status == "completed" else 1
    except KeyError as exc:
        emit({"type": "result", "job_id": req.job_id, "status": "failed", "outputs": [], "error": str(exc)})
        return 2
    except Exception as exc:
        emit({"type": "result", "job_id": req.job_id, "status": "failed", "outputs": [], "error": str(exc)})
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
