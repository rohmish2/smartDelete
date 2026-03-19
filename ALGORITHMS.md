# SmartDelete — Algorithms & AI/ML Pipeline

This document explains every algorithm, ML model, and external API used in SmartDelete — how they work, why they were chosen, and where tokens/credentials are consumed.

---

## Table of Contents

1. [ML Pipeline Overview](#ml-pipeline-overview)
2. [CLIP Embeddings (HuggingFace)](#clip-embeddings-huggingface)
3. [Zero-Shot Classification](#zero-shot-classification)
4. [Perceptual Hashing (Deduplication)](#perceptual-hashing-deduplication)
5. [Face Detection & Clustering](#face-detection--clustering)
6. [Semantic Clustering](#semantic-clustering)
7. [Semantic Search (Anthropic Claude)](#semantic-search-anthropic-claude)
8. [Auto-Delete Scheduling](#auto-delete-scheduling)
9. [Carbon Footprint Calculation](#carbon-footprint-calculation)
10. [Token & Credential Usage Summary](#token--credential-usage-summary)

---

## ML Pipeline Overview

When a photo is scanned, it passes through this pipeline:

```
Photo File
   │
   ├─► Perceptual Hash (imagehash)      → stored in SQLite as `phash`
   │       Used for: duplicate detection
   │
   ├─► CLIP Embedding (open-clip-torch)  → stored in ChromaDB as vector
   │       Used for: semantic search, semantic clustering, classification
   │
   ├─► Zero-Shot Classification (CLIP)   → stored in SQLite as `category`
   │       Used for: auto-delete rules, filtering
   │
   ├─► Face Detection (face_recognition) → stored in SQLite as `face_cluster_id`
   │       Used for: face clustering
   │
   └─► Quality Score (OpenCV)            → stored in SQLite as `quality_score`
           Used for: picking "best" photo in duplicate groups
```

All ML inference runs **locally on your machine**. No images are ever sent to external services. The only external API call is to Anthropic Claude for natural language query decomposition during semantic search.

---

## CLIP Embeddings (HuggingFace)

**What:** CLIP (Contrastive Language-Image Pre-training) is a neural network trained by OpenAI that understands both images and text in a shared embedding space. We use it to convert photos into 512-dimensional vectors.

**Model:** `ViT-B/32` (Vision Transformer, patch size 32)

**Library:** `open-clip-torch` (open-source CLIP implementation)

**How it works:**

```
┌──────────┐     ┌─────────────┐     ┌──────────────────┐
│  Photo   │ ──► │ CLIP Vision │ ──► │ 512-dim vector    │
│  (RGB)   │     │  Encoder    │     │ (normalized to    │
│          │     │ (ViT-B/32)  │     │  unit length)     │
└──────────┘     └─────────────┘     └──────────────────┘

┌──────────┐     ┌─────────────┐     ┌──────────────────┐
│  Text    │ ──► │ CLIP Text   │ ──► │ 512-dim vector    │
│ "beach"  │     │  Encoder    │     │ (same space as    │
│          │     │             │     │  image vectors)   │
└──────────┘     └─────────────┘     └──────────────────┘
```

Because images and text live in the same vector space, we can:
- Compare image-to-image similarity (semantic clustering)
- Compare text-to-image similarity (semantic search)
- Classify images using text labels (zero-shot classification)

**Where the model comes from:**

The model weights are downloaded **once** from HuggingFace Hub on first scan:
- Repository: `timm/vit_base_patch32_clip_224.openai`
- File: `open_clip_pytorch_model.bin` (~400MB)
- Cached locally at: `~/.cache/huggingface/hub/`

**HuggingFace token usage:**
- The model is **public** — no HuggingFace account or token is required
- If you previously logged into HuggingFace and your token expired, it can cause 401 errors even for public models
- Fix: run `huggingface-cli logout` to remove the expired token

**Code location:** `backend/services/embedder.py`

**When it runs:** During scanning (once per photo) and during search (once per query)

---

## Zero-Shot Classification

**What:** Classifies photos into categories without any training data, using CLIP's text-image similarity.

**How it works:**

```
                    ┌─────────────────────────────────────────┐
                    │  Candidate Labels:                       │
                    │  "a screenshot", "a receipt",            │
                    │  "a clothing item", "a document scan",   │
                    │  "a photo", "a meme", "a map"            │
                    └───────────────┬─────────────────────────┘
                                    │
                              CLIP Text Encoder
                                    │
                              ┌─────▼──────┐
Photo ──► CLIP Image Encoder ──► Cosine     ──► Highest scoring
                              │ Similarity  │    label wins
                              └─────────────┘
```

**Algorithm:**
1. Encode the photo with CLIP's vision encoder → image vector
2. Encode each candidate label as "a {label}" with CLIP's text encoder → text vectors
3. Compute cosine similarity between the image vector and each text vector
4. Apply softmax to get probability-like scores
5. Assign the highest-scoring label as the photo's `category`
6. If the max score < 0.25, fall back to `"photo"` (low confidence)

**Categories:** `screenshot`, `receipt`, `clothing item`, `document scan`, `photo`, `meme`, `map`

**Why this approach:** No training data needed. Adding new categories only requires adding a string to the list.

**Code location:** `backend/services/classifier.py`

---

## Perceptual Hashing (Deduplication)

**What:** Generates a fingerprint for each image that is similar for visually similar images, even if they differ in resolution, compression, or minor edits.

**Algorithm: pHash (Perceptual Hash)**

```
Photo ──► Resize to 32×32 ──► Convert to grayscale
      ──► Apply DCT (Discrete Cosine Transform)
      ──► Keep top-left 8×8 DCT coefficients
      ──► Compute median of coefficients
      ──► Each coefficient > median = 1, else = 0
      ──► Result: 64-bit hash string (hex)
```

**Duplicate detection:**
1. Compute pHash for every photo during scanning
2. Compare all pairs using **Hamming distance** (count of differing bits)
3. If Hamming distance ≤ 10, photos are considered near-duplicates
4. Group duplicates together

**Picking the "best" photo in a group:**
- If faces detected: rank by `quality_score` (higher = sharper face)
- If no faces: rank by `size_bytes` (larger file = better quality)

**Quality score calculation:**
```
Quality = min(Laplacian_Variance / 1000, 1.0)
```
The Laplacian operator detects edges. Higher variance = sharper image. Normalized to 0–1 range.

**Library:** `imagehash` (pHash), `opencv-python` (quality scoring)

**Why pHash over other hashes:**
- Average hash: too sensitive to brightness changes
- Difference hash: not robust to rotation
- pHash: best balance of speed and robustness for photo dedup

**Code location:** `backend/services/deduplicator.py`, `backend/processors/photo_processor.py`

---

## Face Detection & Clustering

**What:** Detects faces in photos, generates a 128-dimensional encoding per face, then clusters faces by person using DBSCAN.

**Step 1 — Face Detection & Encoding:**

```
Photo ──► HOG face detector ──► Detected face regions
      ──► For each face:
          ──► Align face using 68 facial landmarks
          ──► Pass through deep neural network
          ──► Output: 128-dimensional face encoding
```

**Library:** `face_recognition` (wraps dlib's CNN-based face encoder)

**Step 2 — Clustering with DBSCAN:**

```
All face encodings ──► DBSCAN(eps=0.5, min_samples=2) ──► Cluster assignments
```

**Why DBSCAN over KMeans:**
- DBSCAN doesn't require knowing the number of people in advance
- It naturally handles outliers (faces that don't belong to any group)
- `eps=0.5`: faces within 0.5 Euclidean distance in 128-d space are considered the same person
- `min_samples=2`: a cluster needs at least 2 photos

**Noise handling:** Faces with label `-1` (DBSCAN noise) are excluded from clusters.

**Labels:** Clusters are labeled as "Person 1", "Person 2", etc. until the user renames them.

**Code location:** `backend/services/face_clusterer.py`

**Note:** This feature requires `dlib` and `face_recognition` to be installed. If unavailable, face clustering is gracefully disabled.

---

## Semantic Clustering

**What:** Groups photos by visual/semantic similarity using CLIP embeddings and KMeans.

**How it works:**

```
All CLIP embeddings ──► KMeans(k=√(n/10)) ──► Cluster assignments
                                                │
                                    Top 5 photos per cluster
                                                │
                                    Claude: "Describe these
                                    photos in 3 words"
                                                │
                                          Cluster label
```

**Number of clusters (k):**
```
k = clamp(floor(sqrt(n_photos / 10)), min=5, max=50)
```
This heuristic scales sub-linearly — 100 photos → 3 clusters (clamped to 5), 1000 photos → 10 clusters, 5000 photos → 22 clusters.

**Why KMeans here (vs DBSCAN for faces):**
- Semantic similarity is more continuous than face identity
- We want every photo in some cluster (no outliers)
- KMeans produces balanced, predictable cluster sizes

**Code location:** `backend/services/semantic_clusterer.py`

---

## Semantic Search (Anthropic Claude)

**What:** Natural language photo search. Users type queries like "beach photos with kids smiling" and get ranked results.

**This is the only feature that calls an external API (Anthropic).**

**How it works — 3-stage pipeline:**

```
┌────────────────────────────────────────────────────────┐
│  Stage 1: Query Decomposition (Claude API)              │
│                                                         │
│  User query: "beach photos with kids smiling"           │
│           │                                             │
│           ▼                                             │
│  Claude receives:                                       │
│    - The user query                                     │
│    - List of available clusters (IDs + labels)          │
│                                                         │
│  Claude returns JSON:                                   │
│  {                                                      │
│    "vector_search_terms": ["beach", "kids smiling"],    │
│    "category_filters": [],                              │
│    "cluster_filters": []                                │
│  }                                                      │
└────────────────────────┬───────────────────────────────┘
                         │
┌────────────────────────▼───────────────────────────────┐
│  Stage 2: Vector Search (Local — ChromaDB + CLIP)       │
│                                                         │
│  For each search term:                                  │
│    1. Encode term with CLIP text encoder → text vector  │
│    2. Query ChromaDB for nearest image vectors          │
│    3. Score = 1 - cosine_distance                       │
│                                                         │
│  Merge results, keep highest score per photo            │
└────────────────────────┬───────────────────────────────┘
                         │
┌────────────────────────▼───────────────────────────────┐
│  Stage 3: Filter & Rank                                 │
│                                                         │
│  Apply category/cluster filters from Claude              │
│  Sort by similarity score descending                    │
│  Return top 50 results                                  │
└─────────────────────────────────────────────────────────┘
```

**What Claude sees:**
- The user's search query (text only)
- A list of cluster IDs and labels (e.g., `[{"cluster_id": "abc", "label": "Beach photos", "type": "semantic"}]`)
- **Claude never sees your photos, file paths, or personal data**

**What Claude returns:**
- A JSON object breaking the query into vector search terms, category filters, and cluster filters
- A single API call per search query

**Anthropic API key:**
- Set via environment variable: `ANTHROPIC_API_KEY=sk-ant-...`
- Used **only** for semantic search — all other features work without it
- Model used: `claude-sonnet-4-6`
- Typical usage: ~500 input tokens + ~100 output tokens per search query

**Cost estimate:** ~$0.002 per search query (as of 2025 pricing)

**Code location:** `backend/services/search_agent.py`

---

## Auto-Delete Scheduling

**What:** Automatically queues photos for deletion based on user-defined rules, but never deletes without explicit confirmation.

**Algorithm:**

```
Every hour (APScheduler):
  For each active rule:
    Find photos WHERE:
      - category = rule.category
      - scanned_at < (now - rule.delay_days)
      - is_deleted = false
      - deletion_scheduled_at IS NULL

    Set deletion_scheduled_at = now()    ← MARKS only, does NOT delete
```

**Safety design:**
```
Rule created → Scheduler marks photos → User reviews in UI → User clicks confirm → send2trash
                                         ▲                         │
                                         │                         ▼
                                    No auto-delete          Files go to OS Trash
                                    without user             (recoverable)
                                    clicking confirm
```

**Why this approach:**
- The scheduler is a "soft" system — it only flags, never acts destructively
- Users must explicitly call `POST /api/pending-deletions/confirm` with specific photo IDs
- Even confirmed deletions use `send2trash`, not permanent deletion

**Code location:** `backend/services/scheduler.py`

---

## Carbon Footprint Calculation

**What:** Estimates CO₂ savings from deleted photo storage.

**Formula:**
```
carbon_saved_grams = (space_saved_bytes / 1,048,576) × 0.007
```

**Where the 0.007 constant comes from:**
- Average data center energy intensity: ~0.007 g CO₂ per MB stored
- This is a rough industry estimate based on:
  - Average PUE (Power Usage Effectiveness) of ~1.2
  - Average grid carbon intensity
  - Storage power consumption per TB
- It's an approximation for educational/motivational purposes, not a precise measurement

**Code location:** `backend/services/analytics.py`

---

## Token & Credential Usage Summary

### HuggingFace (Model Download)

| Aspect | Detail |
|--------|--------|
| **What for** | Downloading CLIP model weights (one-time) |
| **Token required?** | **No** — the model is public |
| **When it's used** | First scan only (model is cached after) |
| **What's downloaded** | `open_clip_pytorch_model.bin` (~400MB) |
| **Cache location** | `~/.cache/huggingface/hub/` |
| **Data sent to HuggingFace** | HTTP GET request for model file — no user data |
| **Common issue** | Expired token from previous login causes 401. Fix: `huggingface-cli logout` |
| **Offline use** | Once cached, works fully offline |

### Anthropic Claude API

| Aspect | Detail |
|--------|--------|
| **What for** | Semantic search query decomposition |
| **Token required?** | **Yes** — `ANTHROPIC_API_KEY` environment variable |
| **When it's used** | Each time user performs a semantic search |
| **Model** | `claude-sonnet-4-6` |
| **What's sent** | User's search query text + cluster ID/label list |
| **What's NOT sent** | Photos, file paths, personal data, thumbnails |
| **Response** | JSON with search terms, category filters, cluster filters |
| **Tokens per query** | ~500 input + ~100 output |
| **Cost per query** | ~$0.002 |
| **Without API key** | All features work except semantic search |

### Data Privacy Summary

```
┌──────────────────────────────────────────────────┐
│              Runs 100% Locally                    │
│                                                   │
│  ✓ Photo scanning and indexing                    │
│  ✓ CLIP embeddings (inference)                    │
│  ✓ Zero-shot classification                      │
│  ✓ Perceptual hashing                            │
│  ✓ Face detection and clustering                  │
│  ✓ Semantic clustering                            │
│  ✓ Duplicate detection                            │
│  ✓ Auto-delete scheduling                         │
│  ✓ Analytics and carbon calculation               │
│  ✓ All file operations (trash, thumbnails)        │
├──────────────────────────────────────────────────┤
│              External Calls                       │
│                                                   │
│  → HuggingFace: model download (one-time, public) │
│  → Anthropic: search query text only (per search) │
│                                                   │
│  ✗ Photos are NEVER uploaded anywhere             │
│  ✗ File paths are NEVER sent externally           │
│  ✗ No telemetry, no analytics, no tracking        │
└──────────────────────────────────────────────────┘
```

---

## Algorithm Comparison Table

| Algorithm | Library | Purpose | Complexity | Runs |
|-----------|---------|---------|------------|------|
| pHash | `imagehash` | Duplicate detection | O(1) per image, O(n²) pairwise | Per scan |
| CLIP ViT-B/32 | `open-clip-torch` | Embeddings, classification | ~50ms per image (CPU) | Per scan |
| DBSCAN | `scikit-learn` | Face clustering | O(n²) worst case | After scan |
| KMeans | `scikit-learn` | Semantic clustering | O(n·k·i) | After scan |
| Laplacian variance | `opencv-python` | Image sharpness scoring | O(pixels) | Per scan |
| Cosine similarity | `chromadb` | Vector search | O(n) with HNSW index | Per search |
| Claude decomposition | `anthropic` | Query understanding | 1 API call | Per search |
