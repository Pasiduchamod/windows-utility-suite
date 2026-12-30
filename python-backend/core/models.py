"""Data models for the uniform local processing job protocol."""

from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional


@dataclass
class JobRequest:
    job_id: str
    tool_id: str
    input_files: List[str]
    output_dir: str
    options: Dict[str, Any] = field(default_factory=dict)


@dataclass
class JobResult:
    job_id: str
    status: str  # "completed" | "failed" | "cancelled"
    outputs: List[str] = field(default_factory=list)
    error: Optional[str] = None
    metadata: Dict[str, Any] = field(default_factory=dict)


ProgressCallback = Callable[[int, str], None]
