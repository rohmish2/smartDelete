"""CLIP embedding generation."""

import asyncio
from functools import lru_cache
from pathlib import Path

import open_clip
import torch
from PIL import Image

from backend.config import CLIP_MODEL, CLIP_PRETRAINED


@lru_cache(maxsize=1)
def _load_model():
    model, _, preprocess = open_clip.create_model_and_transforms(CLIP_MODEL, pretrained=CLIP_PRETRAINED)
    model.eval()
    tokenizer = open_clip.get_tokenizer(CLIP_MODEL)
    return model, preprocess, tokenizer


def _embed_image_sync(path: Path) -> list[float]:
    model, preprocess, _ = _load_model()
    image = preprocess(Image.open(path).convert("RGB")).unsqueeze(0)
    with torch.no_grad():
        features = model.encode_image(image)
        features /= features.norm(dim=-1, keepdim=True)
    return features[0].tolist()


def _embed_text_sync(text: str) -> list[float]:
    model, _, tokenizer = _load_model()
    tokens = tokenizer([text])
    with torch.no_grad():
        features = model.encode_text(tokens)
        features /= features.norm(dim=-1, keepdim=True)
    return features[0].tolist()


async def get_image_embedding(path: Path) -> list[float]:
    return await asyncio.to_thread(_embed_image_sync, path)


async def get_text_embedding(text: str) -> list[float]:
    return await asyncio.to_thread(_embed_text_sync, text)
