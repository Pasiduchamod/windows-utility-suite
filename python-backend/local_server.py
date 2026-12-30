"""Strictly localhost-only (127.0.0.1) HTTP bridge with live progress polling.

Allows the React UI (both in `npm run dev` preview and desktop mode) to execute
real local file conversions and stream real progress percentages (e.g. 50%, 65%)
without sending any data outside the user's computer.
"""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import base64
import json
import mimetypes
import sys
import tempfile
import threading
import uuid
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parent))

# Register all built-in processing engines
from engines.pdf import processor as _pdf_processor  # noqa: F401,E402
from engines.pdf import ocr_processor as _ocr_processor  # noqa: F401,E402
from engines.image import processor as _image_processor  # noqa: F401,E402
from engines.video import processor as _video_processor  # noqa: F401,E402
from engines.audio import processor as _audio_processor  # noqa: F401,E402
from engines.document import processor as _document_processor  # noqa: F401,E402
from engines.archive import processor as _archive_processor  # noqa: F401,E402

from core.binfinder import find_binary  # noqa: E402
from core.models import JobRequest  # noqa: E402
from core.registry import get_processor, list_registered_tools  # noqa: E402
from core.security import sanitize_filename  # noqa: E402

HOST = "127.0.0.1"
PORT = 8765
BASE_TEMP = Path(tempfile.gettempdir()) / "UtilitySuiteOfflineServer"
BASE_TEMP.mkdir(parents=True, exist_ok=True)
DOWNLOAD_STORE: dict[str, Path] = {}
JOB_STORE: dict[str, dict] = {}
JOB_LOCK = threading.Lock()


def _cors_headers(handler: BaseHTTPRequestHandler) -> None:
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
    handler.send_header("Access-Control-Allow-Headers", "Content-Type")


def _send_json(handler: BaseHTTPRequestHandler, status: int, payload: dict) -> None:
    body = json.dumps(payload).encode("utf-8")
    handler.send_response(status)
    _cors_headers(handler)
    handler.send_header("Content-Type", "application/json")
    handler.send_header("Content-Length", str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)


def _check_binary(name: str) -> dict:
    path = find_binary(name)
    return {"name": name, "installed": path is not None, "path": path}


def _update_job(target_job_id: str, **fields) -> None:
    with JOB_LOCK:
        if target_job_id in JOB_STORE:
            JOB_STORE[target_job_id].update(fields)


def _execute_job(job_id: str, tool_id: str, options: dict, files_data: list) -> dict:
    job_dir = BASE_TEMP / job_id
    in_dir = job_dir / "in"
    out_dir = job_dir / "out"
    in_dir.mkdir(parents=True, exist_ok=True)
    out_dir.mkdir(parents=True, exist_ok=True)

    _update_job(job_id, status="processing", progress=5, message="Preparing input files…")

    input_paths: list[str] = []
    try:
        total_in = max(1, len(files_data))
        for idx, item in enumerate(files_data, start=1):
            orig_name = sanitize_filename(str(item.get("name", "file")))
            b64 = str(item.get("data_base64", ""))
            if not b64:
                continue
            target = in_dir / orig_name
            counter = 1
            while target.exists():
                p = Path(orig_name)
                target = in_dir / f"{p.stem}_{counter}{p.suffix}"
                counter += 1
            target.write_bytes(base64.b64decode(b64))
            input_paths.append(str(target))
            _update_job(job_id, progress=min(10, 5 + int(idx / total_in * 5)))

        processor = get_processor(tool_id)
        req = JobRequest(
            job_id=job_id,
            tool_id=tool_id,
            input_files=input_paths,
            output_dir=str(out_dir),
            options=options,
        )
        processor.validate(req)

        def on_progress(percent: int, message: str) -> None:
            clamped = max(0, min(99, int(percent)))
            _update_job(job_id, status="processing", progress=clamped, message=message)

        result = processor.run(req, on_progress)

        outputs = [Path(p) for p in result.outputs if Path(p).is_file()]
        if not outputs:
            raise RuntimeError("No output files were produced.")

        downloads = []
        if len(outputs) == 1:
            out_file = outputs[0]
            token = str(uuid.uuid4())
            DOWNLOAD_STORE[token] = out_file
            downloads.append(
                {
                    "name": out_file.name,
                    "size": out_file.stat().st_size,
                    "url": f"http://{HOST}:{PORT}/download/{token}",
                }
            )
        else:
            bundle_path = out_dir / "results_bundle.zip"
            with zipfile.ZipFile(str(bundle_path), "w", compression=zipfile.ZIP_DEFLATED) as zf:
                for out_file in outputs:
                    zf.write(str(out_file), arcname=out_file.name)
            token = str(uuid.uuid4())
            DOWNLOAD_STORE[token] = bundle_path
            downloads.append(
                {
                    "name": bundle_path.name,
                    "size": bundle_path.stat().st_size,
                    "url": f"http://{HOST}:{PORT}/download/{token}",
                    "file_count": len(outputs),
                }
            )

        payload = {
            "job_id": job_id,
            "status": "completed",
            "progress": 100,
            "message": "Completed",
            "downloads": downloads,
            "output_count": len(outputs),
            "metadata": result.metadata,
        }
        _update_job(job_id, **payload)
        return payload
    except Exception as exc:
        err_payload = {
            "job_id": job_id,
            "status": "failed",
            "progress": 100,
            "message": str(exc),
            "error": str(exc),
        }
        _update_job(job_id, **err_payload)
        return err_payload


class LocalEngineHandler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        _cors_headers(self)
        self.end_headers()

    def do_GET(self) -> None:
        if self.path == "/health":
            _send_json(
                self,
                200,
                {
                    "status": "ok",
                    "tools": list_registered_tools(),
                    "engines": {
                        "ffmpeg": _check_binary("ffmpeg"),
                        "ffprobe": _check_binary("ffprobe"),
                        "tesseract": _check_binary("tesseract"),
                        "soffice": _check_binary("soffice"),
                        "qpdf": _check_binary("qpdf"),
                        "7z": _check_binary("7z"),
                    },
                },
            )
            return

        if self.path.startswith("/jobs/"):
            job_id = self.path.removeprefix("/jobs/").strip("/")
            with JOB_LOCK:
                job = JOB_STORE.get(job_id)
            if not job:
                _send_json(self, 404, {"error": "Job not found."})
                return
            _send_json(self, 200, dict(job))
            return

        if self.path.startswith("/download/"):
            token = self.path.removeprefix("/download/").strip("/")
            file_path = DOWNLOAD_STORE.get(token)
            if not file_path or not file_path.exists():
                _send_json(self, 404, {"error": "Output file not found or expired."})
                return
            data = file_path.read_bytes()
            ctype, _ = mimetypes.guess_type(str(file_path))
            self.send_response(200)
            _cors_headers(self)
            self.send_header("Content-Type", ctype or "application/octet-stream")
            self.send_header("Content-Disposition", f'attachment; filename="{file_path.name}"')
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        _send_json(self, 404, {"error": "Not found"})

    def do_POST(self) -> None:
        if self.path not in ("/process", "/jobs"):
            _send_json(self, 404, {"error": "Not found"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length)
            payload = json.loads(raw.decode("utf-8"))
        except Exception as exc:
            _send_json(self, 400, {"error": f"Invalid JSON request: {exc}"})
            return

        tool_id = str(payload.get("tool_id", "")).strip()
        options = dict(payload.get("options") or {})
        files_data = list(payload.get("files") or [])
        if not tool_id:
            _send_json(self, 400, {"error": "Missing tool_id."})
            return

        job_id = str(uuid.uuid4())
        with JOB_LOCK:
            JOB_STORE[job_id] = {
                "job_id": job_id,
                "status": "processing",
                "progress": 1,
                "message": "Queued…",
            }

        if self.path == "/jobs":
            worker = threading.Thread(
                target=_execute_job,
                args=(job_id, tool_id, options, files_data),
                daemon=True,
            )
            worker.start()
            _send_json(self, 202, {"job_id": job_id, "status": "processing", "progress": 1})
            return

        # Synchronous fallback endpoint
        result = _execute_job(job_id, tool_id, options, files_data)
        _send_json(self, 200 if result["status"] == "completed" else 400, result)


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), LocalEngineHandler)
    print(f"Utility Suite local engine server running on http://{HOST}:{PORT}")
    print(f"Registered tools ({len(list_registered_tools())}): {', '.join(list_registered_tools())}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
