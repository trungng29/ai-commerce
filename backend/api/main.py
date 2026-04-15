"""
FastAPI Backend - E-Commerce AI System
Routes: /api/dashboard, /api/chat, /api/customers, /api/knowledge
"""
import os, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent))

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
import pymongo
from datetime import datetime, timedelta
import random

app = FastAPI(title="E-Commerce AI API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
_mongo_client = None

def get_db():
    global _mongo_client
    if _mongo_client is None:
        _mongo_client = pymongo.MongoClient(MONGO_URL, serverSelectionTimeoutMS=5000)
    return _mongo_client["ecommerce_ai"]


# ─── Pydantic Models ──────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    message: str
    customer_id: Optional[str] = None
    history: Optional[List[dict]] = []

class IndexRequest(BaseModel):
    force: bool = False


# ─── Dashboard ────────────────────────────────────────────────────────────────

@app.get("/api/dashboard")
async def dashboard():
    try:
        db = get_db()

        total_customers = db.customers.count_documents({})
        total_products  = db.products.count_documents({})
        total_orders    = db.orders.count_documents({})

        # Doanh thu
        pipeline_rev = [
            {"$match": {"status": "Hoàn thành"}},
            {"$group": {"_id": None, "total": {"$sum": "$total_amount"}}}
        ]
        rev_result = list(db.orders.aggregate(pipeline_rev))
        total_revenue = rev_result[0]["total"] if rev_result else 0

        # Phân khúc khách hàng
        seg_pipeline = [{"$group": {"_id": "$segment", "count": {"$sum": 1}}}]
        segments_raw = list(db.customers.aggregate(seg_pipeline))
        segment_data = {s["_id"]: s["count"] for s in segments_raw}

        # Doanh thu theo tháng (12 tháng gần nhất)
        monthly_pipeline = [
            {"$match": {"status": "Hoàn thành", "created_at": {"$gte": datetime.now() - timedelta(days=365)}}},
            {"$group": {
                "_id": {"year": {"$year": "$created_at"}, "month": {"$month": "$created_at"}},
                "revenue": {"$sum": "$total_amount"},
                "orders":  {"$sum": 1}
            }},
            {"$sort": {"_id.year": 1, "_id.month": 1}}
        ]
        monthly_raw = list(db.orders.aggregate(monthly_pipeline))
        monthly_data = [
            {
                "month": f"{r['_id']['year']}-{r['_id']['month']:02d}",
                "revenue": r["revenue"],
                "orders": r["orders"]
            } for r in monthly_raw
        ]

        # Top sản phẩm
        top_products_pipeline = [
            {"$unwind": "$items"},
            {"$match": {"status": "Hoàn thành"}},
            {"$group": {
                "_id": "$items.product_name",
                "total_revenue": {"$sum": {"$multiply": ["$items.price", "$items.quantity"]}},
                "sold": {"$sum": "$items.quantity"}
            }},
            {"$sort": {"total_revenue": -1}},
            {"$limit": 5}
        ]
        top_products = list(db.orders.aggregate(top_products_pipeline))

        # Phân bố hành vi
        behavior_pipeline = [
            {"$group": {"_id": "$action", "count": {"$sum": 1}}},
            {"$sort": {"count": -1}}
        ]
        behavior_dist = list(db.behaviors.aggregate(behavior_pipeline))

        return {
            "total_customers": total_customers,
            "total_products": total_products,
            "total_orders": total_orders,
            "total_revenue": total_revenue,
            "segment_distribution": segment_data,
            "monthly_revenue": monthly_data,
            "top_products": [{"name": p["_id"], "revenue": p["total_revenue"], "sold": p["sold"]} for p in top_products],
            "behavior_distribution": [{"action": b["_id"], "count": b["count"]} for b in behavior_dist],
        }
    except Exception as e:
        raise HTTPException(500, f"Lỗi dashboard: {str(e)}")


# ─── Customer Analysis ────────────────────────────────────────────────────────

@app.get("/api/customers")
async def list_customers(page: int = 1, limit: int = 20, segment: str = None, search: str = None):
    try:
        db = get_db()
        query = {}
        if segment:
            query["segment"] = segment
        if search:
            query["$or"] = [
                {"name": {"$regex": search, "$options": "i"}},
                {"customer_id": {"$regex": search, "$options": "i"}},
                {"email": {"$regex": search, "$options": "i"}},
            ]
        total = db.customers.count_documents(query)
        customers = list(db.customers.find(query, {"_id": 0})
                          .sort("total_spent", -1)
                          .skip((page-1)*limit)
                          .limit(limit))
        return {"customers": customers, "total": total, "page": page, "limit": limit}
    except Exception as e:
        raise HTTPException(500, str(e))


@app.get("/api/customers/{customer_id}")
async def get_customer(customer_id: str):
    try:
        db = get_db()
        customer = db.customers.find_one({"customer_id": customer_id}, {"_id": 0})
        if not customer:
            raise HTTPException(404, "Không tìm thấy khách hàng")

        # Lấy behaviors
        behaviors = list(db.behaviors.find(
            {"customer_id": customer_id}, {"_id": 0}
        ).sort("timestamp", -1).limit(200))

        # Lấy orders
        orders = list(db.orders.find(
            {"customer_id": customer_id}, {"_id": 0}
        ).sort("created_at", -1).limit(20))

        # Chạy model
        from backend.models.behavior_model import predict_customer
        prediction = predict_customer(behaviors)

        # Serialize datetime
        for b in behaviors:
            if isinstance(b.get("timestamp"), datetime):
                b["timestamp"] = b["timestamp"].isoformat()
        for o in orders:
            if isinstance(o.get("created_at"), datetime):
                o["created_at"] = o["created_at"].isoformat()
        if isinstance(customer.get("registered_at"), datetime):
            customer["registered_at"] = customer["registered_at"].isoformat()
        if isinstance(customer.get("last_active"), datetime):
            customer["last_active"] = customer["last_active"].isoformat()

        return {
            "customer": customer,
            "prediction": prediction,
            "recent_behaviors": behaviors[:50],
            "recent_orders": orders,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))


# ─── Chat ─────────────────────────────────────────────────────────────────────

@app.post("/api/chat")
async def chat(req: ChatRequest):
    try:
        from backend.rag.engine import rag_chat, build_index, get_index_stats
        stats = get_index_stats()
        if stats["total_chunks"] == 0:
            build_index()

        behavior_info = None
        if req.customer_id:
            db = get_db()
            behaviors = list(db.behaviors.find(
                {"customer_id": req.customer_id}, {"_id": 0}
            ).sort("timestamp", -1).limit(100))
            from backend.models.behavior_model import predict_customer
            behavior_info = predict_customer(behaviors)

        result = await rag_chat(req.message, behavior_info, req.history)
        return {
            "answer": result["answer"],
            "sources": result["sources"],
            "customer_context": behavior_info,
        }
    except Exception as e:
        raise HTTPException(500, str(e))


# ─── Knowledge Base ───────────────────────────────────────────────────────────

@app.get("/api/knowledge")
async def knowledge_stats():
    from backend.rag.engine import get_index_stats
    stats = get_index_stats()
    docs = []
    kb_dir = Path(__file__).parent.parent / "knowledge_base" / "documents"
    for f in kb_dir.glob("*.md"):
        stat = f.stat()
        docs.append({
            "name": f.stem.replace("_", " ").title(),
            "filename": f.name,
            "size_kb": round(stat.st_size / 1024, 2),
            "chunks": stats["sources"].get(f.stem, 0),
            "updated_at": datetime.fromtimestamp(stat.st_mtime).strftime("%d/%m/%Y"),
        })
    return {"documents": docs, "total_chunks": stats["total_chunks"], "embed_model": stats["embed_model"]}


@app.post("/api/knowledge/rebuild")
async def rebuild_index(req: IndexRequest):
    from backend.rag.engine import build_index
    count = build_index(force=req.force)
    return {"message": "Rebuild thành công", "total_chunks": count}


# ─── Healthcheck ──────────────────────────────────────────────────────────────

@app.get("/api/health")
async def health():
    try:
        db = get_db()
        db.command("ping")
        mongo_ok = True
    except:
        mongo_ok = False
    return {"status": "ok", "mongo": mongo_ok, "timestamp": datetime.now().isoformat()}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.api.main:app", host="0.0.0.0", port=8000, reload=True)
