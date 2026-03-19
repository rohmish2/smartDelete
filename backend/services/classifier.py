"""Zero-shot photo type classification using CLIP."""

import asyncio
from pathlib import Path

import open_clip
import torch
from PIL import Image

from backend.services.embedder import _load_model

CANDIDATE_LABELS = [
    "screenshot",
    "receipt",
    "clothing item",
    "document scan",
    "photo",
    "meme",
    "map",
]


def _classify_sync(path: Path) -> str:
    model, preprocess, tokenizer = _load_model()

    image = preprocess(Image.open(path).convert("RGB")).unsqueeze(0)
    texts = tokenizer([f"a {label}" for label in CANDIDATE_LABELS])

    with torch.no_grad():
        image_features = model.encode_image(image)
        text_features = model.encode_text(texts)
        image_features /= image_features.norm(dim=-1, keepdim=True)
        text_features /= text_features.norm(dim=-1, keepdim=True)
        similarity = (image_features @ text_features.T).softmax(dim=-1)

    scores = similarity[0].tolist()
    max_idx = scores.index(max(scores))

    if scores[max_idx] < 0.25:
        return "photo"
    return CANDIDATE_LABELS[max_idx]


async def classify_image(path: Path) -> str:
    return await asyncio.to_thread(_classify_sync, path)
