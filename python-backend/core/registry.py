"""Registry mapping tool IDs to modular processor implementations."""

from typing import Dict, List, Type
from core.base import BaseProcessor

_REGISTRY: Dict[str, Type[BaseProcessor]] = {}


def register_processor(processor_cls: Type[BaseProcessor]) -> Type[BaseProcessor]:
    if not processor_cls.tool_id:
        raise ValueError("Processor class must define a non-empty tool_id.")
    _REGISTRY[processor_cls.tool_id] = processor_cls
    return processor_cls


def get_processor(tool_id: str) -> BaseProcessor:
    cls = _REGISTRY.get(tool_id)
    if cls is None:
        raise KeyError(f"Tool '{tool_id}' is not implemented yet.")
    return cls()


def list_registered_tools() -> List[str]:
    return sorted(_REGISTRY.keys())
