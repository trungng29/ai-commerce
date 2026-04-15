import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader } from 'lucide-react';
import { sendChat, getCustomers } from '../utils/api';

const QUICK_CHIPS = [
  'Chính sách đổi trả hàng thế nào?',
  'Có gì giảm giá không?',
  'Bảo hành laptop Dell bao lâu?',
  'Trả góp 0% điều kiện gì?',
  'Thời gian giao hàng bao lâu?',
];

function SegmentBadge({ seg }) {
  const cls = { VIP: 'vip', Loyal: 'loyal', New: 'new', 'At-Risk': 'atrisk' }[seg] || 'info';
  return <span className={`badge badge-${cls}`}>{seg}</span>;
}

function GaugeBar({ label, value, color }) {
  return (
    <div className="metric-bar">
      <div className="metric-bar-label"><span>{label}</span><span style={{ color, fontFamily: 'JetBrains Mono', fontWeight: 700 }}>{(value * 100).toFixed(0)}%</span></div>
      <div className="metric-bar-track"><div className="metric-bar-fill" style={{ width: `${value * 100}%`, background: color }} /></div>
    </div>
  );
}

export default function Chat() {
  const [messages, setMessages] = useState([{
    role: 'assistant',
    content: 'Xin chào! Tôi là trợ lý tư vấn AI của E-Commerce Store. Tôi có thể giúp bạn tìm hiểu sản phẩm, chính sách, khuyến mãi và nhiều hơn nữa. Hãy đặt câu hỏi nhé! 😊',
    sources: []
  }]);
  const [input, setInput]           = useState('');
  const [loading, setLoading]       = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [custOptions, setCustOptions] = useState([]);
  const [custContext, setCustContext] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    getCustomers({ limit: 50 }).then(d => setCustOptions(d.customers || [])).catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const send = async (text) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;
    setInput('');

    const userMsg = { role: 'user', content: msg };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await sendChat({
        message: msg,
        customer_id: customerId || null,
        history: messages.slice(-8),
      });
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: res.answer,
        sources: res.sources || [],
      }]);
      if (res.customer_context) setCustContext(res.customer_context);
    } catch (e) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: '⚠️ Không thể kết nối tới server. Hãy kiểm tra backend đang chạy.',
        sources: [],
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  return (
    <div className="chat-layout">
      {/* Main chat */}
      <div className="chat-main">
        {/* Customer selector */}
        <div style={{ padding: '10px 24px', borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Khách hàng:</span>
          <select
            className="cid-select"
            value={customerId}
            onChange={e => { setCustomerId(e.target.value); setCustContext(null); }}
          >
            <option value="">-- Tư vấn ẩn danh --</option>
            {custOptions.map(c => (
              <option key={c.customer_id} value={c.customer_id}>
                {c.customer_id} — {c.name} [{c.segment}]
              </option>
            ))}
          </select>
          {customerId && <span style={{ fontSize: 11, color: 'var(--accent)', background: 'rgba(108,99,255,0.1)', padding: '3px 8px', borderRadius: 99, border: '1px solid rgba(108,99,255,0.2)' }}>AI đang phân tích hành vi</span>}
        </div>

        {/* Messages */}
        <div className="chat-messages">
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role === 'user' ? 'user' : 'bot'}`}>
              <div className={`msg-avatar ${m.role === 'user' ? 'user' : 'bot'}`}>
                {m.role === 'user' ? <User size={14} /> : <Bot size={14} />}
              </div>
              <div>
                <div className="msg-bubble">{m.content}</div>
                {m.sources?.length > 0 && (
                  <div className="msg-sources">
                    {m.sources.map((s, j) => (
                      <span key={j} className="source-tag">📄 {s.source} ({(s.relevance * 100).toFixed(0)}%)</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="msg bot">
              <div className="msg-avatar bot"><Bot size={14} /></div>
              <div className="msg-bubble" style={{ display: 'flex', gap: 4, alignItems: 'center', minWidth: 50 }}>
                <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Quick chips */}
        <div className="quick-chips">
          {QUICK_CHIPS.map((c, i) => (
            <button key={i} className="chip" onClick={() => send(c)}>{c}</button>
          ))}
        </div>

        {/* Input */}
        <div className="chat-input-area">
          <textarea
            className="chat-input"
            placeholder="Nhập câu hỏi của bạn..."
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            rows={1}
          />
          <button className="btn-send" onClick={() => send()} disabled={loading || !input.trim()}>
            {loading ? <Loader size={16} className="spin-anim" /> : <Send size={16} />}
          </button>
        </div>
      </div>

      {/* Right sidebar: customer context */}
      <div className="chat-sidebar">
        <div style={{ padding: '16px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>Thông tin khách hàng</div>
        </div>

        {!customerId ? (
          <div style={{ padding: 20, textAlign: 'center' }}>
            <Bot size={32} style={{ color: 'var(--text-muted)', margin: '0 auto 10px' }} />
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Chọn khách hàng để xem phân tích AI</p>
          </div>
        ) : custContext ? (
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Segment */}
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Phân khúc dự đoán</div>
              <SegmentBadge seg={custContext.segment} />
            </div>

            {/* Gauges */}
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Chỉ số</div>
              <GaugeBar label="Xác suất mua hàng" value={custContext.purchase_probability} color="var(--accent-3)" />
              <GaugeBar label="Rủi ro rời bỏ" value={custContext.churn_risk} color="var(--atrisk)" />
            </div>

            {/* Phương pháp */}
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Phương pháp</div>
              <div style={{ fontSize: 12, color: 'var(--accent)', background: 'rgba(108,99,255,0.1)', padding: '6px 10px', borderRadius: 6, border: '1px solid rgba(108,99,255,0.2)' }}>
                {custContext.method || 'Heuristic'}
              </div>
            </div>

            {/* Top products */}
            {custContext.top_products?.length > 0 && (
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Sản phẩm gợi ý</div>
                <div className="prod-list">
                  {custContext.top_products.slice(0, 4).map((p, i) => (
                    <div key={i} className="prod-item">
                      <div className="prod-rank">{i + 1}</div>
                      <div className="prod-name">{p.product_name}</div>
                      <div className="prod-conf">{(p.confidence * 100).toFixed(0)}%</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ padding: 20, textAlign: 'center' }}>
            <div className="spinner" />
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 10 }}>Đang phân tích...</p>
          </div>
        )}
      </div>
    </div>
  );
}
