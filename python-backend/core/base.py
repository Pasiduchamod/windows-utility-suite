"""Base contract implemented by every modular processing engine."""

from abc import ABC, abstractmethod
from core.models import JobRequest, JobResult, ProgressCallback


class BaseProcessor(ABC):
    tool_id: str = ""

    @abstractmethod
    def validate(self, request: JobRequest) -> None:
        """Validate inputs and options. Raise ValueError on invalid input."""

    @abstractmethod
    def run(self, request: JobRequest, progress: ProgressCallback) -> JobResult:
        """Execute the real local file processing task and return JobResult."""
