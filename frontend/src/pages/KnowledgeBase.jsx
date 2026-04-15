import React, { useState, useEffect } from 'react';
import { FileText, RefreshCw, Zap, Database, CheckCircle } from 'lucide-react';
import { getKnowledge, rebuildIndex } from '../utils/api';

export default function KnowledgeBase() {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [rebuilding, setRebuilding] = useState(false);
  const [msg, setMsg]         = useState('');

  const load = () => {
    setLoading(true);
    getKnowledge().then(setData).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleRebuild = async (force = false) => {
    setRebuilding(true);
    setMsg('');
    try {
      const res = await rebuildIndex(force);
      setMsg(`✅ ${res.message} — ${res.total_chunks} chunks`);
      load();
    } catch (e) {
      setMsg('❌ Lỗi rebuild: ' + e.message);
    } finally {
      setRebuilding(false);
    }
  };

  return (
    <div className="page-body">
      {/* Header stats */}
      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', maxWidth: 700 }}>
        <div className="kpi-card">
          <div className="kpi-label">Tài liệu</div>
          <div className="kpi-value" style={{ color: 'var(--accent)' }}>{data?.documents?.length ?? '—'}</div>
          <div className="kpi-icon"><FileText /></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Tổng chunks</div>
          <div className="kpi-value" style={{ color: 'var(--accent-3)' }}>{data?.total_chunks ?? '—'}</div>
          <div className="kpi-icon"><Database /></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Embed model</div>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent-4)', marginTop: 6, fontFamily: 'JetBrains Mono', wordBreak: 'break-all' }}>
            {data?.embed_model ?? '—'}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 24 }}>
        <button className="btn" onClick={() => handleRebuild(false)} disabled={rebuilding}
          style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {rebuilding ? <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> : <Zap size={14} />}
          Build Index
        </button>
        <button className="btn btn-ghost" onClick={() => handleRebuild(true)} disabled={rebuilding}
          style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={14} /> Force Rebuild
        </button>
        <button className="btn btn-ghost" onClick={load} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={14} /> Làm mới
        </button>
      </div>

      {msg && (
        <div style={{ padding: '10px 16px', background: 'rgba(67,233,123,0.1)', border: '1px solid rgba(67,233,123,0.3)', borderRadius: 8, fontSize: 13, color: 'var(--accent-3)', marginBottom: 20 }}>
          {msg}
        </div>
      )}

      {/* Documents */}
      <div className="card">
        <div className="section-title">Tài liệu trong Knowledge Base</div>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 30 }}><div className="spinner" /></div>
        ) : (
          (data?.documents || []).map((doc, i) => (
            <div key={i} className="doc-item">
              <div className="doc-icon"><FileText /></div>
              <div className="doc-info">
                <div className="doc-name">{doc.name}</div>
                <div className="doc-meta">{doc.filename} · {doc.size_kb} KB · Cập nhật: {doc.updated_at}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 16, color: 'var(--accent)' }}>{doc.chunks}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase' }}>chunks</div>
                </div>
                {doc.chunks > 0 && <CheckCircle size={16} style={{ color: 'var(--accent-3)' }} />}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Info box */}
      <div className="card" style={{ marginTop: 16, background: 'rgba(108,99,255,0.05)', borderColor: 'rgba(108,99,255,0.2)' }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)', marginBottom: 10 }}>⚡ Về RAG System</div>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
          <p>• <b>Embedding model:</b> paraphrase-multilingual-MiniLM-L12-v2 (chạy local, hỗ trợ tiếng Việt)</p>
          <p>• <b>Vector DB:</b> ChromaDB (lưu persistent tại <code style={{ background: 'var(--border)', padding: '1px 5px', borderRadius: 4, fontFamily: 'JetBrains Mono' }}>backend/chroma_db</code>)</p>
          <p>• <b>Chunk size:</b> ~500 tokens, overlap 50 tokens</p>
          <p>• <b>LLM:</b> Ollama (DeepSeek / Llama) — nếu không có Ollama, hệ thống dùng fallback answer từ context</p>
          <p>• <b>Similarity:</b> Cosine similarity</p>
        </div>
      </div>
    </div>
  );
}
