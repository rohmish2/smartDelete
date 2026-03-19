"""Abstract FileProcessor base class."""

from abc import ABC, abstractmethod
from pathlib import Path


class FileProcessor(ABC):
    SUPPORTED_EXTENSIONS: list[str] = []

    @abstractmethod
    async def scan(self, path: Path) -> dict:
        """Return metadata dict for a single file."""
        ...

    @abstractmethod
    async def embed(self, path: Path) -> list[float]:
        """Return a CLIP-compatible embedding vector."""
        ...

    @abstractmethod
    async def classify(self, path: Path) -> str:
        """Return a category label e.g. 'screenshot', 'receipt', 'photo'."""
        ...

    @abstractmethod
    async def deduplicate_hash(self, path: Path) -> str:
        """Return a perceptual hash string for dedup comparison."""
        ...
