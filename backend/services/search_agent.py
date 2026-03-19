"""Claude-powered semantic search agent."""

import json

import anthropic
import chromadb

from backend.config import get_api_key, CHROMA_PATH, CLAUDE_MODEL
from backend.services.embedder import get_text_embedding

SYSTEM_PROMPT = """You are a photo search assistant. Given a user query and a list of available photo clusters,
decompose the query into:
1. vector_search_terms: a list of text phrases to use for CLIP similarity search
2. category_filters: optional list of photo categories to filter by (screenshot, receipt, clothing item, document scan, photo, meme, map)
3. cluster_filters: optional list of cluster IDs to restrict results to

Respond with JSON only, no markdown:
{"vector_search_terms": [...], "category_filters": [...], "cluster_filters": [...]}"""


async def semantic_search(
    query: str,
    clusters: list[dict],
    collection_name: str = "photo_embeddings",
) -> tuple[list[dict], str]:
    """
    Run Claude-powered semantic search.

    Returns (results, reasoning) where results is a list of
    {"id": str, "score": float} dicts.
    """
    api_key = get_api_key()
    if not api_key:
        return [], "Anthropic API key not configured. Add it in Settings."
    client = anthropic.Anthropic(api_key=api_key)

    cluster_summary = json.dumps(
        [{"cluster_id": c["cluster_id"], "label": c.get("label", ""), "type": c.get("type", "")} for c in clusters],
        indent=2,
    )

    response = client.messages.create(
        model=CLAUDE_MODEL,
        max_tokens=1024,
        system=SYSTEM_PROMPT,
        messages=[
            {
                "role": "user",
                "content": f"Query: {query}\n\nAvailable clusters:\n{cluster_summary}",
            }
        ],
    )

    response_text = response.content[0].text
    try:
        decomposition = json.loads(response_text)
    except json.JSONDecodeError:
        decomposition = {"vector_search_terms": [query], "category_filters": [], "cluster_filters": []}

    # Run vector search in ChromaDB
    chroma_client = chromadb.PersistentClient(path=CHROMA_PATH)
    try:
        collection = chroma_client.get_collection(name=collection_name)
    except Exception:
        return [], "No embeddings collection found. Run a scan first."

    all_results: dict[str, float] = {}

    for term in decomposition.get("vector_search_terms", [query]):
        query_embedding = await get_text_embedding(term)
        results = collection.query(
            query_embeddings=[query_embedding],
            n_results=50,
        )
        if results and results["ids"]:
            for doc_id, distance in zip(results["ids"][0], results["distances"][0]):
                score = max(0.0, 1.0 - distance)
                if doc_id not in all_results or score > all_results[doc_id]:
                    all_results[doc_id] = score

    # Sort by score descending
    sorted_results = sorted(all_results.items(), key=lambda x: x[1], reverse=True)

    reasoning = f"Found {len(sorted_results)} photos matching query '{query}' using terms: {decomposition.get('vector_search_terms', [query])}"

    return [{"id": doc_id, "score": round(score, 3)} for doc_id, score in sorted_results[:50]], reasoning
