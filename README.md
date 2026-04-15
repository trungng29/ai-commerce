# 🛒 E-Commerce AI — Hệ thống Phân tích Hành vi Khách hàng

Hệ thống AI tư vấn thương mại điện tử tích hợp **RAG** + **Deep Learning** theo mô tả trong báo cáo.

---

## 📁 Cấu trúc Project

```
ecommerce-ai/
├── backend/
│   ├── api/
│   │   └── main.py              # FastAPI server
│   ├── models/
│   │   └── behavior_model.py    # CustomerBehaviorTransformer
│   ├── rag/
│   │   └── engine.py            # RAG pipeline (ChromaDB + SentenceTransformer)
│   ├── knowledge_base/
│   │   └── documents/           # Tài liệu .md cho RAG
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx    # Trang dashboard
│   │   │   ├── Chat.jsx         # Chat tư vấn
│   │   │   ├── Customers.jsx    # Phân tích khách hàng
│   │   │   └── KnowledgeBase.jsx
│   │   ├── utils/api.js
│   │   ├── App.js
│   │   └── index.css
│   └── package.json
├── scripts/
│   └── generate_mock_data.py    # Sinh dữ liệu giả
└── docker-compose.yml
```

---

## 🚀 Hướng dẫn cài đặt & chạy (từ đầu đến cuối)

### Yêu cầu
- Python 3.10+
- Node.js 18+
- MongoDB (hoặc Docker)
- Git

---

### BƯỚC 1 — Cài MongoDB

**Cách A (Docker - Khuyến nghị):**
```bash
docker run -d --name ecommerce-mongo -p 27017:27017 mongo:7
```

**Cách B (Cài thẳng trên máy):**
- Windows: https://www.mongodb.com/try/download/community
- Mac: `brew install mongodb-community`
- Ubuntu: `sudo apt install mongodb`

---

### BƯỚC 2 — Cài backend Python

```bash
# Di chuyển vào thư mục backend
cd ecommerce-ai/backend

# Tạo virtual environment (khuyến nghị)
python -m venv venv

# Kích hoạt venv
# Windows:
venv\Scripts\activate
# Mac/Linux:
source venv/bin/activate

# Cài packages
pip install -r requirements.txt
```

> ⚠️ Lần đầu chạy sẽ tự tải model SentenceTransformer (~120MB). Cần kết nối Internet.

---

### BƯỚC 3 — Sinh dữ liệu mock

```bash
# Trong thư mục gốc ecommerce-ai/
# (Đảm bảo venv đang active)

cd ecommerce-ai
python scripts/generate_mock_data.py
```

Output mong đợi:
```
✅ Đã tạo 500 khách hàng
✅ Đã tạo ~15000 hành vi
✅ Đã tạo ~1200 đơn hàng
✅ Đã tạo 20 sản phẩm
🎉 Hoàn tất! Dữ liệu đã sẵn sàng.
```

---

### BƯỚC 4 — Build RAG Index

```bash
# Vẫn trong thư mục backend, với venv active
cd backend
python -c "
import sys; sys.path.insert(0, '..')
from backend.rag.engine import build_index
build_index(force=True)
"
```

Hoặc có thể bỏ qua — index sẽ tự build khi gọi API lần đầu.

---

### BƯỚC 5 — Khởi động Backend

```bash
# Từ thư mục gốc ecommerce-ai/
# (venv phải đang active)

cd ecommerce-ai

# Windows:
set PYTHONPATH=.
uvicorn backend.api.main:app --reload --host 0.0.0.0 --port 8000

# Mac/Linux:
PYTHONPATH=. uvicorn backend.api.main:app --reload --host 0.0.0.0 --port 8000
```

✅ Backend chạy tại: http://localhost:8000  
✅ API docs tại: http://localhost:8000/docs

---

### BƯỚC 6 — Khởi động Frontend

Mở terminal mới:

```bash
cd ecommerce-ai/frontend

# Cài dependencies (lần đầu)
npm install

# Chạy dev server
npm start
```

✅ Frontend chạy tại: http://localhost:3000

---

### BƯỚC 7 (Tùy chọn) — Cài Ollama để chat thật

Nếu không cài Ollama, chatbot vẫn hoạt động với **fallback mode** (trả lời từ context).

Để có trải nghiệm chat đầy đủ với LLM:

```bash
# Tải Ollama từ https://ollama.ai
# Sau đó pull model:
ollama pull deepseek-r1:1.5b

# Ollama tự chạy ngầm trên cổng 11434
```

---

## 🎯 Tính năng

| Trang | Tính năng |
|-------|-----------|
| **Dashboard** | KPI cards, biểu đồ doanh thu, phân khúc khách hàng, top sản phẩm |
| **Chat Tư Vấn** | RAG chatbot, chọn customer để AI phân tích hành vi trước khi trả lời |
| **Phân Tích KH** | Deep Learning predict: segment, purchase prob, churn risk, gợi ý sản phẩm |
| **Knowledge Base** | Quản lý tài liệu, build/rebuild vector index |

---

## 🔧 Cấu hình

Chỉnh file `backend/.env`:

```env
MONGO_URL=mongodb://localhost:27017
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=deepseek-r1:1.5b   # hoặc llama3.2, qwen2.5, v.v.
```

---

## ❓ Troubleshooting

**Lỗi kết nối MongoDB:**
```bash
# Kiểm tra MongoDB đang chạy
mongosh --eval "db.runCommand({ping:1})"
```

**Lỗi import module:**
```bash
# Đảm bảo chạy từ thư mục gốc ecommerce-ai/ với PYTHONPATH=.
PYTHONPATH=. python scripts/generate_mock_data.py
```

**Frontend lỗi CORS / không lấy được data:**
- Kiểm tra backend đang chạy trên cổng 8000
- File `frontend/package.json` có `"proxy": "http://localhost:8000"` để proxy API

**Lỗi `torch` install chậm:**
```bash
# Cài CPU-only version cho nhanh hơn:
pip install torch --index-url https://download.pytorch.org/whl/cpu
```
