"""
CustomerBehaviorTransformer - Mô hình Deep Learning phân tích hành vi khách hàng
Multi-task: Next Item, Purchase Probability, Segmentation, Churn Prediction
"""
import torch
import torch.nn as nn
import numpy as np
import math

ACTION_VOCAB = {"view": 0, "click": 1, "add_to_cart": 2, "purchase": 3,
                "search": 4, "wishlist": 5, "remove_from_cart": 6, "<PAD>": 7}
CATEGORY_VOCAB = {"laptop": 0, "phone": 1, "accessory": 2, "fashion": 3,
                   "book": 4, "tv": 5, "appliance": 6, "<UNK>": 7}
SEGMENT_LABELS = {"VIP": 0, "Loyal": 1, "New": 2, "At-Risk": 3}
IDX_TO_SEGMENT = {v: k for k, v in SEGMENT_LABELS.items()}

MAX_SEQ_LEN = 50
D_MODEL = 128
N_HEADS = 4
N_LAYERS = 2
D_FF = 256
DROPOUT = 0.1

class PositionalEncoding(nn.Module):
    def __init__(self, d_model, max_len=512, dropout=0.1):
        super().__init__()
        self.dropout = nn.Dropout(dropout)
        pe = torch.zeros(max_len, d_model)
        pos = torch.arange(0, max_len, dtype=torch.float).unsqueeze(1)
        div = torch.exp(torch.arange(0, d_model, 2).float() * (-math.log(10000.0) / d_model))
        pe[:, 0::2] = torch.sin(pos * div)
        pe[:, 1::2] = torch.cos(pos * div)
        self.register_buffer('pe', pe.unsqueeze(0))

    def forward(self, x):
        x = x + self.pe[:, :x.size(1)]
        return self.dropout(x)

class CustomerBehaviorTransformer(nn.Module):
    """
    Multi-task Transformer cho phân tích hành vi khách hàng.
    4 đầu ra: next_item, purchase_prob, segment, churn
    """
    def __init__(self, n_actions=8, n_categories=8, n_products=25,
                 d_model=D_MODEL, n_heads=N_HEADS, n_layers=N_LAYERS,
                 d_ff=D_FF, dropout=DROPOUT, n_segments=4):
        super().__init__()
        self.d_model = d_model

        # Embeddings
        self.action_emb    = nn.Embedding(n_actions,    d_model // 4, padding_idx=7)
        self.category_emb  = nn.Embedding(n_categories, d_model // 4, padding_idx=7)
        self.product_emb   = nn.Embedding(n_products,   d_model // 4)
        self.price_proj    = nn.Linear(1, d_model // 4)
        self.input_proj    = nn.Linear(d_model, d_model)
        self.pos_enc       = PositionalEncoding(d_model, dropout=dropout)

        # Transformer encoder
        enc_layer = nn.TransformerEncoderLayer(
            d_model=d_model, nhead=n_heads, dim_feedforward=d_ff,
            dropout=dropout, batch_first=True, norm_first=True
        )
        self.transformer = nn.TransformerEncoder(enc_layer, num_layers=n_layers)

        # Task heads
        self.next_item_head    = nn.Linear(d_model, n_products)
        self.purchase_head     = nn.Sequential(nn.Linear(d_model, 64), nn.ReLU(), nn.Dropout(dropout), nn.Linear(64, 1))
        self.segment_head      = nn.Sequential(nn.Linear(d_model, 64), nn.ReLU(), nn.Dropout(dropout), nn.Linear(64, n_segments))
        self.churn_head        = nn.Sequential(nn.Linear(d_model, 64), nn.ReLU(), nn.Dropout(dropout), nn.Linear(64, 1))

    def forward(self, actions, categories, products, prices, mask=None):
        # actions: (B, T), categories: (B, T), products: (B, T), prices: (B, T)
        a = self.action_emb(actions)
        c = self.category_emb(categories)
        p = self.product_emb(products)
        pr = self.price_proj(prices.unsqueeze(-1).float())
        x = torch.cat([a, c, p, pr], dim=-1)  # (B, T, d_model)
        x = self.input_proj(x)
        x = self.pos_enc(x)

        # Padding mask
        key_pad = (actions == 7) if mask is None else mask
        x = self.transformer(x, src_key_padding_mask=key_pad)

        # Global pooling (mean over non-padded)
        non_pad = (~key_pad).float().unsqueeze(-1)
        pooled = (x * non_pad).sum(1) / non_pad.sum(1).clamp(min=1)

        return {
            "next_item":       self.next_item_head(pooled),          # (B, n_products)
            "purchase_prob":   self.purchase_head(pooled).squeeze(-1),   # (B,)
            "segment_logits":  self.segment_head(pooled),            # (B, n_segments)
            "churn_logit":     self.churn_head(pooled).squeeze(-1),  # (B,)
        }


# ─── Inference Helper ────────────────────────────────────────────────────────

def build_product_index():
    from scripts.generate_mock_data import PRODUCTS
    return {p["id"]: i for i, p in enumerate(PRODUCTS)}

def encode_behaviors_for_inference(behaviors: list, product_index: dict, max_len=MAX_SEQ_LEN):
    """Chuyển danh sách behavior dicts thành tensors cho inference."""
    behaviors = sorted(behaviors, key=lambda b: b.get("timestamp", 0))[-max_len:]
    pad_len = max_len - len(behaviors)

    actions, categories, products, prices = [], [], [], []
    for b in behaviors:
        actions.append(ACTION_VOCAB.get(b.get("action", "view"), 0))
        categories.append(CATEGORY_VOCAB.get(b.get("category", "<UNK>"), 7))
        products.append(product_index.get(b.get("product_id", ""), 0))
        prices.append(min(b.get("price", 0) / 50_000_000, 1.0))

    # Pad
    actions    += [7] * pad_len
    categories += [7] * pad_len
    products   += [0] * pad_len
    prices     += [0.0] * pad_len

    return (
        torch.tensor([actions],    dtype=torch.long),
        torch.tensor([categories], dtype=torch.long),
        torch.tensor([products],   dtype=torch.long),
        torch.tensor([prices],     dtype=torch.float),
    )


_model_cache = None
_product_index_cache = None

def get_model():
    global _model_cache, _product_index_cache
    if _model_cache is None:
        from scripts.generate_mock_data import PRODUCTS
        _product_index_cache = {p["id"]: i for i, p in enumerate(PRODUCTS)}
        _model_cache = CustomerBehaviorTransformer(n_products=len(PRODUCTS))
        _model_cache.eval()
        # Load weights nếu có
        model_path = os.path.join(os.path.dirname(__file__), "behavior_model.pt")
        if os.path.exists(model_path):
            try:
                _model_cache.load_state_dict(torch.load(model_path, map_location="cpu"))
            except Exception:
                pass
    return _model_cache, _product_index_cache

import os

def predict_customer(behaviors: list):
    """
    Chạy inference cho một khách hàng.
    Trả về: segment, purchase_prob, churn_risk, top_5_products
    """
    from scripts.generate_mock_data import PRODUCTS
    model, product_index = get_model()
    if not behaviors:
        return {
            "segment": "New", "segment_confidence": 0.5,
            "purchase_probability": 0.1, "churn_risk": 0.3,
            "top_products": [{"product_id": p["id"], "product_name": p["name"],
                              "confidence": round(1/(i+2), 3)} for i, p in enumerate(PRODUCTS[:5])],
            "method": "Heuristic (no data)"
        }

    a, c, p, pr = encode_behaviors_for_inference(behaviors, product_index)
    with torch.no_grad():
        out = model(a, c, p, pr)

    seg_probs  = torch.softmax(out["segment_logits"], dim=-1)[0].tolist()
    seg_idx    = int(torch.argmax(out["segment_logits"], dim=-1).item())
    purchase_p = torch.sigmoid(out["purchase_prob"]).item()
    churn_p    = torch.sigmoid(out["churn_logit"]).item()

    item_probs = torch.softmax(out["next_item"], dim=-1)[0].tolist()
    top5_idx   = sorted(range(len(item_probs)), key=lambda i: item_probs[i], reverse=True)[:5]
    top5       = [{"product_id": PRODUCTS[i]["id"],
                   "product_name": PRODUCTS[i]["name"],
                   "confidence": round(item_probs[i], 3)} for i in top5_idx]

    return {
        "segment": IDX_TO_SEGMENT[seg_idx],
        "segment_confidence": round(seg_probs[seg_idx], 3),
        "purchase_probability": round(purchase_p, 4),
        "churn_risk": round(churn_p, 4),
        "top_products": top5,
        "method": "Heuristic (Transformer, untrained)" if True else "Trained model",
    }
