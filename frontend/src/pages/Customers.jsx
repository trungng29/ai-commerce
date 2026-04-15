import React, { useState, useEffect } from 'react';
import { Search, ChevronRight, TrendingDown, ShoppingBag, Star } from 'lucide-react';
import { getCustomers, getCustomer } from '../utils/api';

const SEG_COLORS = { VIP: 'var(--vip)', Loyal: 'var(--loyal)', New: 'var(--new)', 'At-Risk': 'var(--atrisk)' };
const SEG_CLASS  = { VIP: 'vip', Loyal: 'loyal', New: 'new', 'At-Risk': 'atrisk' };

function fmt(n) {
  if (!n) return '0';
  if (n >= 1e9) return (n / 1e9).toFixed(1) + ' tỷ';
  if (n >= 1e6) return (n / 1e6).toFixed(0) + ' tr';
  return n.toLocaleString('vi-VN');
}

function GaugeBar({ label, value, color }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 5 }}>
        <span>{label}</span>
        <span style={{ color, fontFamily: 'JetBrains Mono', fontWeight: 700 }}>{(value * 100).toFixed(0)}%</span>
      </div>
      <div style={{ height: 6, background: 'var(--border)', borderRadius: 99, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${value * 100}%`, background: color, borderRadius: 99, transition: 'width 0.6s ease' }} />
      </div>
    </div>
  );
}

function CustomerDetail({ data, onClose }) {
  const { customer, prediction, recent_orders } = data;
  const seg = customer.segment;

  return (
    <div style={{ flex: 1, overflow: 'auto', padding: '0 28px 28px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 24, paddingTop: 24 }}>
        <div style={{ width: 52, height: 52, borderRadius: 14, background: `linear-gradient(135deg, ${SEG_COLORS[seg] || 'var(--accent)'}, var(--accent))`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 700, color: 'white', flexShrink: 0 }}>
          {customer.name?.[0] || '?'}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 17, fontWeight: 700 }}>{customer.name}</span>
            <span className={`badge badge-${SEG_CLASS[seg] || 'info'}`}>{seg}</span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>{customer.email}</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>ID: <b style={{ color: 'var(--text-secondary)' }}>{customer.customer_id}</b></span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>ĐK: <b style={{ color: 'var(--text-secondary)' }}>{customer.registered_at?.slice(0, 10)}</b></span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 24, textAlign: 'right' }}>
          <div><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Tổng chi tiêu</div><div style={{ fontFamily: 'JetBrains Mono', fontWeight: 700, color: 'var(--accent-3)' }}>{fmt(customer.total_spent)} đ</div></div>
          <div><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Đơn hàng</div><div style={{ fontFamily: 'JetBrains Mono', fontWeight: 700 }}>{customer.num_orders}</div></div>
          <div><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Điểm tích lũy</div><div style={{ fontFamily: 'JetBrains Mono', fontWeight: 700, color: 'var(--vip)' }}>{customer.loyalty_points}</div></div>
        </div>
      </div>

      {/* AI Prediction */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 14, marginBottom: 20 }}>
        <div className="card card-sm" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>Xác suất mua hàng</div>
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <svg viewBox="0 0 80 80" width="80" height="80">
              <circle cx="40" cy="40" r="32" fill="none" stroke="var(--border)" strokeWidth="6"/>
              <circle cx="40" cy="40" r="32" fill="none" stroke="var(--accent-3)" strokeWidth="6"
                strokeDasharray={`${(prediction.purchase_probability * 201).toFixed(0)} 201`}
                strokeLinecap="round" transform="rotate(-90 40 40)"/>
            </svg>
            <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 14 }}>
              {(prediction.purchase_probability * 100).toFixed(0)}%
            </div>
          </div>
        </div>
        <div className="card card-sm" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>Rủi ro rời bỏ</div>
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <svg viewBox="0 0 80 80" width="80" height="80">
              <circle cx="40" cy="40" r="32" fill="none" stroke="var(--border)" strokeWidth="6"/>
              <circle cx="40" cy="40" r="32" fill="none" stroke="var(--atrisk)" strokeWidth="6"
                strokeDasharray={`${(prediction.churn_risk * 201).toFixed(0)} 201`}
                strokeLinecap="round" transform="rotate(-90 40 40)"/>
            </svg>
            <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 14 }}>
              {(prediction.churn_risk * 100).toFixed(0)}%
            </div>
          </div>
        </div>
        <div className="card card-sm" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>Phân khúc dự đoán</div>
          <div style={{ marginTop: 20 }}>
            <span className={`badge badge-${SEG_CLASS[prediction.segment] || 'info'}`} style={{ fontSize: 13, padding: '6px 16px' }}>{prediction.segment}</span>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>Confidence {(prediction.segment_confidence * 100).toFixed(0)}%</div>
          </div>
        </div>
        <div className="card card-sm" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>Phương pháp</div>
          <div style={{ marginTop: 16, fontSize: 12, color: 'var(--accent)', background: 'rgba(108,99,255,0.1)', padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(108,99,255,0.2)' }}>Heuristic</div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 6 }}>Transformer-based model</div>
        </div>
      </div>

      {/* Suggested Products */}
      {prediction.top_products?.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="section-title">Sản phẩm gợi ý</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 10 }}>
            {prediction.top_products.map((p, i) => (
              <div key={i} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px', textAlign: 'center' }}>
                <div style={{ width: 28, height: 28, borderRadius: 6, background: 'rgba(108,99,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 6px', fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>{i + 1}</div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.4, marginBottom: 4 }}>{p.product_name}</div>
                <div style={{ fontFamily: 'JetBrains Mono', fontSize: 11, color: 'var(--accent-3)' }}>{(p.confidence * 100).toFixed(0)}%</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Orders */}
      <div className="card">
        <div className="section-title">Đơn hàng gần đây</div>
        <div className="table-wrapper">
          <table>
            <thead><tr><th>Mã đơn</th><th>Sản phẩm</th><th>Tổng tiền</th><th>Trạng thái</th><th>Ngày</th></tr></thead>
            <tbody>
              {(recent_orders || []).slice(0, 8).map((o, i) => {
                const statusMap = { 'Hoàn thành': 'success', 'Đang giao': 'info', 'Đã hủy': 'danger', 'Chờ xác nhận': 'warning' };
                return (
                  <tr key={i}>
                    <td style={{ fontFamily: 'JetBrains Mono', fontSize: 11 }}>{o.order_id}</td>
                    <td style={{ fontSize: 12, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {o.items?.map(it => it.product_name).join(', ')}
                    </td>
                    <td style={{ fontFamily: 'JetBrains Mono', fontSize: 12, color: 'var(--accent-3)' }}>{fmt(o.total_amount)} đ</td>
                    <td><span className={`badge badge-${statusMap[o.status] || 'info'}`}>{o.status}</span></td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{o.created_at?.slice(0, 10)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function Customers() {
  const [list, setList]       = useState([]);
  const [total, setTotal]     = useState(0);
  const [page, setPage]       = useState(1);
  const [search, setSearch]   = useState('');
  const [segment, setSegment] = useState('');
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail]   = useState(null);

  const load = () => {
    setLoading(true);
    getCustomers({ page, limit: 20, segment: segment || undefined, search: search || undefined })
      .then(d => { setList(d.customers || []); setTotal(d.total || 0); })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [page, segment]);

  const handleSearch = (e) => { e.preventDefault(); setPage(1); load(); };

  const selectCustomer = (c) => {
    setSelected(c.customer_id);
    setDetailLoading(true);
    setDetail(null);
    getCustomer(c.customer_id)
      .then(setDetail)
      .catch(console.error)
      .finally(() => setDetailLoading(false));
  };

  const SEGS = ['', 'VIP', 'Loyal', 'New', 'At-Risk'];
  const SEG_LABELS = { '': 'Tất cả', VIP: 'VIP', Loyal: 'Thường xuyên', New: 'Mới', 'At-Risk': 'At-Risk' };

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 57px)' }}>
      {/* Left list */}
      <div style={{ width: 360, borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
          <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <input className="search-input" placeholder="Tìm theo tên, ID, email..." value={search} onChange={e => setSearch(e.target.value)} />
            <button className="btn" type="submit" style={{ padding: '8px 12px' }}><Search size={14} /></button>
          </form>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SEGS.map(s => (
              <button key={s} onClick={() => { setSegment(s); setPage(1); }}
                style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, fontWeight: 600, cursor: 'pointer', border: '1px solid', transition: 'all 0.15s',
                  background: segment === s ? 'var(--accent)' : 'transparent',
                  color: segment === s ? 'white' : 'var(--text-muted)',
                  borderColor: segment === s ? 'var(--accent)' : 'var(--border)' }}>
                {SEG_LABELS[s]}
              </button>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, overflow: 'auto' }}>
          {loading ? (
            <div style={{ padding: 30, textAlign: 'center' }}><div className="spinner" /></div>
          ) : list.map(c => (
            <div key={c.customer_id}
              onClick={() => selectCustomer(c)}
              style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', cursor: 'pointer', transition: 'background 0.15s',
                background: selected === c.customer_id ? 'var(--bg-hover)' : 'transparent',
                borderLeft: selected === c.customer_id ? '3px solid var(--accent)' : '3px solid transparent' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 34, height: 34, borderRadius: 8, background: `linear-gradient(135deg,${SEG_COLORS[c.segment]||'var(--accent)'},var(--accent))`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13, color: 'white', flexShrink: 0 }}>
                  {c.name?.[0]}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                    <span className={`badge badge-${SEG_CLASS[c.segment]||'info'}`} style={{ fontSize: 10, padding: '1px 6px' }}>{c.segment}</span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{c.customer_id} · {c.email}</div>
                </div>
                <ChevronRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              </div>
            </div>
          ))}
        </div>

        <div style={{ padding: '10px 16px', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)' }}>
          <span>Tổng: {total} khách</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn btn-ghost" style={{ padding: '4px 10px', fontSize: 11 }} onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>‹ Trước</button>
            <span style={{ padding: '4px 8px', fontSize: 11 }}>Trang {page}</span>
            <button className="btn btn-ghost" style={{ padding: '4px 10px', fontSize: 11 }} onClick={() => setPage(p => p + 1)} disabled={list.length < 20}>Sau ›</button>
          </div>
        </div>
      </div>

      {/* Right detail */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        {!selected ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
            <ShoppingBag size={48} style={{ marginBottom: 16, opacity: 0.3 }} />
            <p style={{ fontSize: 14 }}>Chọn khách hàng để xem phân tích</p>
          </div>
        ) : detailLoading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
            <div><div className="spinner" style={{ width: 32, height: 32 }} /><p style={{ color: 'var(--text-muted)', marginTop: 12, textAlign: 'center', fontSize: 13 }}>Đang phân tích AI...</p></div>
          </div>
        ) : detail ? (
          <CustomerDetail data={detail} onClose={() => setSelected(null)} />
        ) : null}
      </div>
    </div>
  );
}
