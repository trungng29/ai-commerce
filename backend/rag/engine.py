"""
RAG Engine - Retrieval-Augmented Generation
Sử dụng ChromaDB + SentenceTransformer + Ollama (hoặc fallback response)
"""
import os, glob, re
from pathlib import Path
from typing import Optional

# ─── Config ──────────────────────────────────────────────────────────────────
KNOWLEDGE_BASE_DIR = Path(__file__).parent.parent / "knowledge_base" / "documents"
CHROMA_PERSIST_DIR = Path(__file__).parent.parent / "chroma_db"
EMBED_MODEL = "paraphrase-multilingual-MiniLM-L12-v2"
OLLAMA_URL  = os.getenv("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "deepseek-r1:1.5b")
CHUNK_SIZE   = 500
CHUNK_OVERLAP = 50

# ─── Lazy imports ─────────────────────────────────────────────────────────────
_chroma_collection = None
_embedder = None

def _get_embedder():
    global _embedder
    if _embedder is None:
        from sentence_transformers import SentenceTransformer
        _embedder = SentenceTransformer(EMBED_MODEL)
    return _embedder

def _get_collection():
    global _chroma_collection
    if _chroma_collection is None:
        import chromadb
        client = chromadb.PersistentClient(path=str(CHROMA_PERSIST_DIR))
        _chroma_collection = client.get_or_create_collection(
            name="knowledge_base",
            metadata={"hnsw:space": "cosine"}
        )
    return _chroma_collection


# ─── Chunking ────────────────────────────────────────────────────────────────

def chunk_text(text: str, chunk_size=CHUNK_SIZE, overlap=CHUNK_OVERLAP):
    words = text.split()
    chunks, i = [], 0
    while i < len(words):
        chunk = " ".join(words[i:i+chunk_size])
        chunks.append(chunk)
        i += chunk_size - overlap
    return chunks


# ─── Index building ──────────────────────────────────────────────────────────

def build_index(force=False):
    """Load docs từ knowledge_base, chunk & embed vào ChromaDB."""
    col = _get_collection()
    emb = _get_embedder()

    if not force and col.count() > 0:
        print(f"✅ Index đã tồn tại ({col.count()} chunks). Bỏ qua rebuild.")
        return col.count()

    # Xóa cũ
    existing = col.get()["ids"]
    if existing:
        col.delete(ids=existing)

    docs_path = glob.glob(str(KNOWLEDGE_BASE_DIR / "*.md"))
    all_ids, all_texts, all_metas, all_embeddings = [], [], [], []

    for doc_path in docs_path:
        fname = Path(doc_path).stem
        with open(doc_path, "r", encoding="utf-8") as f:
            content = f.read()
        chunks = chunk_text(content)
        for j, chunk in enumerate(chunks):
            cid = f"{fname}_{j}"
            all_ids.append(cid)
            all_texts.append(chunk)
            all_metas.append({"source": fname, "chunk_idx": j})

    if all_texts:
        embeddings = emb.encode(all_texts, show_progress_bar=True, batch_size=32)
        all_embeddings = embeddings.tolist()
        col.add(ids=all_ids, documents=all_texts, metadatas=all_metas, embeddings=all_embeddings)

    print(f"✅ Đã index {len(all_ids)} chunks từ {len(docs_path)} tài liệu.")
    return len(all_ids)


# ─── Retrieval ────────────────────────────────────────────────────────────────

def retrieve(query: str, top_k=5):
    col = _get_collection()
    emb = _get_embedder()

    if col.count() == 0:
        build_index()

    q_emb = emb.encode([query])[0].tolist()
    results = col.query(query_embeddings=[q_emb], n_results=min(top_k, col.count()))

    docs, metas, distances = results["documents"][0], results["metadatas"][0], results["distances"][0]
    relevance_scores = [round(1 - d, 4) for d in distances]

    return [
        {"text": d, "source": m["source"], "relevance": r}
        for d, m, r in zip(docs, metas, relevance_scores)
    ]


# ─── Prompt building ─────────────────────────────────────────────────────────

SYSTEM_PROMPT = """Bạn là trợ lý tư vấn bán hàng thông minh của E-Commerce AI Store.
Nhiệm vụ: Tư vấn sản phẩm, chính sách, khuyến mãi dựa trên dữ liệu nội bộ.
Phong cách: Thân thiện, chuyên nghiệp, ngắn gọn, đúng trọng tâm.
Luôn trả lời bằng tiếng Việt."""

BEHAVIOR_CONTEXT_TEMPLATE = """
[THÔNG TIN KHÁCH HÀNG]
- Phân khúc: {segment}
- Xác suất mua: {purchase_prob:.0%}
- Rủi ro rời bỏ: {churn_risk:.0%}
- Sản phẩm gợi ý: {top_products}
"""

def build_prompt(query: str, context_chunks: list, behavior_ctx: Optional[str] = None,
                 chat_history: Optional[list] = None):
    ctx = "\n\n---\n\n".join(f"[{c['source']}]\n{c['text']}" for c in context_chunks)
    beh = behavior_ctx or ""
    history_txt = ""
    if chat_history:
        for msg in chat_history[-6:]:
            role = "Khách" if msg["role"] == "user" else "Trợ lý"
            history_txt += f"{role}: {msg['content']}\n"

    return f"""{beh}

[TÀI LIỆU THAM KHẢO]
{ctx}

[LỊCH SỬ HỘI THOẠI]
{history_txt}

[CÂU HỎI HIỆN TẠI]
{query}

Trả lời:"""


# ─── LLM Call (Ollama) with fallback ─────────────────────────────────────────

async def call_ollama(prompt: str, system: str = SYSTEM_PROMPT) -> str:
    import httpx
    payload = {
        "model": OLLAMA_MODEL,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user",   "content": prompt},
        ],
        "stream": False,
        "options": {"temperature": 0.3, "num_predict": 512},
    }
    try:
        async with httpx.AsyncClient(timeout=30) as c:
            r = await c.post(f"{OLLAMA_URL}/api/chat", json=payload)
            r.raise_for_status()
            data = r.json()
            return data["message"]["content"].strip()
    except Exception as e:
        return None  # Caller sẽ xử lý fallback


def fallback_answer(query: str, chunks: list) -> str:
    """Trả lời đơn giản từ context khi không có Ollama."""
    if not chunks:
        return "Xin lỗi, tôi không tìm thấy thông tin liên quan. Vui lòng liên hệ hotline 1900 xxxx để được hỗ trợ."
    best = chunks[0]["text"]
    # Lấy 3 câu đầu
    sentences = re.split(r'(?<=[.!?])\s+', best)[:4]
    answer = " ".join(sentences)
    sources = list({c["source"] for c in chunks[:3]})
    return f"{answer}\n\n📚 Nguồn: {', '.join(sources)}"


# ─── Main RAG chat function ───────────────────────────────────────────────────

async def rag_chat(query: str, behavior_info: Optional[dict] = None,
                   chat_history: Optional[list] = None):
    # 1. Retrieve
    chunks = retrieve(query, top_k=5)

    # 2. Build behavior context
    beh_ctx = None
    if behavior_info:
        top_p = ", ".join(p["product_name"] for p in behavior_info.get("top_products", [])[:3])
        beh_ctx = BEHAVIOR_CONTEXT_TEMPLATE.format(
            segment=behavior_info.get("segment", "N/A"),
            purchase_prob=behavior_info.get("purchase_probability", 0),
            churn_risk=behavior_info.get("churn_risk", 0),
            top_products=top_p or "N/A",
        )

    # 3. Build prompt
    prompt = build_prompt(query, chunks, beh_ctx, chat_history)

    # 4. LLM
    answer = await call_ollama(prompt)
    if not answer:
        answer = fallback_answer(query, chunks)

    return {
        "answer": answer,
        "sources": [{"source": c["source"], "relevance": c["relevance"]} for c in chunks[:3]],
        "used_ollama": answer != fallback_answer(query, chunks),
    }


# ─── Index stats ─────────────────────────────────────────────────────────────

def get_index_stats():
    try:
        col = _get_collection()
        count = col.count()
        sources = {}
        if count > 0:
            all_metas = col.get(include=["metadatas"])["metadatas"]
            for m in all_metas:
                src = m.get("source", "unknown")
                sources[src] = sources.get(src, 0) + 1
        return {"total_chunks": count, "sources": sources, "embed_model": EMBED_MODEL}
    except Exception as e:
        return {"total_chunks": 0, "sources": {}, "error": str(e)}
