import React, { useEffect, useState } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, Tooltip as BTooltip
} from 'recharts';
import { Users, Package, ShoppingCart, TrendingUp, RefreshCw } from 'lucide-react';
import { getDashboard } from '../utils/api';

const SEGMENT_COLORS = { VIP: '#f7c948', Loyal: '#6c63ff', New: '#43e97b', 'At-Risk': '#ff6584' };
const SEGMENT_VI = { VIP: 'VIP', Loyal: 'Thường xuyên', New: 'Mới', 'At-Risk': 'Tiềm ẩn rời bỏ' };

function fmt(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(1) + ' tỷ';
  if (n >= 1e6) return (n / 1e6).toFixed(0) + ' tr';
  return n?.toLocaleString('vi-VN') ?? '0';
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
      <p style={{ color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color, fontWeight: 600 }}>
          {p.name}: {p.name === 'Doanh thu' ? fmt(p.value) + ' đ' : p.value?.toLocaleString()}
        </p>
      ))}
    </div>
  );
};

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getDashboard()
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) return (
    <div className="page-body" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
      <div><div className="spinner" style={{ width: 32, height: 32 }} /><p style={{ color: 'var(--text-muted)', marginTop: 12, textAlign: 'center', fontSize: 13 }}>Đang tải dữ liệu...</p></div>
    </div>
  );

  if (!data) return <div className="page-body"><p style={{ color: 'var(--atrisk)' }}>Lỗi tải dữ liệu. Kiểm tra backend.</p></div>;

  const segmentPieData = Object.entries(data.segment_distribution || {}).map(([k, v]) => ({
    name: SEGMENT_VI[k] || k, value: v, color: SEGMENT_COLORS[k] || '#6c63ff'
  }));

  const monthlyData = (data.monthly_revenue || []).map(m => ({
    ...m, month: m.month?.slice(5) + '/' + m.month?.slice(0, 4)
  }));

  const behaviorData = (data.behavior_distribution || []).map(b => ({
    action: b.action, count: b.count
  }));

  return (
    <div className="page-body">
      {/* KPI */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Khách hàng</div>
          <div className="kpi-value" style={{ color: '#6c63ff' }}>{data.total_customers?.toLocaleString()}</div>
          <div className="kpi-icon"><Users /></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Sản phẩm</div>
          <div className="kpi-value" style={{ color: '#43e97b' }}>{data.total_products}</div>
          <div className="kpi-icon"><Package /></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Đơn hàng</div>
          <div className="kpi-value" style={{ color: '#f7c948' }}>{data.total_orders?.toLocaleString()}</div>
          <div className="kpi-icon"><ShoppingCart /></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Doanh thu</div>
          <div className="kpi-value" style={{ color: '#ff6584', fontSize: 20 }}>{fmt(data.total_revenue)} đ</div>
          <div className="kpi-icon"><TrendingUp /></div>
        </div>
      </div>

      {/* Charts row 1 */}
      <div className="charts-grid">
        <div className="card">
          <div className="section-title">Doanh thu theo tháng</div>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickFormatter={v => fmt(v)} />
              <Tooltip content={<CustomTooltip />} />
              <Legend />
              <Line type="monotone" dataKey="revenue" name="Doanh thu" stroke="#6c63ff" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="orders" name="Đơn hàng" stroke="#43e97b" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="section-title">Phân khúc khách hàng</div>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={segmentPieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                dataKey="value" nameKey="name" paddingAngle={3}>
                {segmentPieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip formatter={(v, n) => [v + ' KH', n]} contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
              <Legend iconType="circle" formatter={(v) => <span style={{ fontSize: 12 }}>{v}</span>} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts row 2 */}
      <div className="charts-grid">
        <div className="card">
          <div className="section-title">Phân bố hành vi</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={behaviorData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="action" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="count" name="Lượt" fill="#6c63ff" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="section-title">Top sản phẩm bán chạy</div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr><th>#</th><th>Sản phẩm</th><th>Doanh thu</th></tr>
              </thead>
              <tbody>
                {(data.top_products || []).map((p, i) => (
                  <tr key={i}>
                    <td style={{ color: 'var(--text-muted)', fontFamily: 'JetBrains Mono', fontSize: 12 }}>{i + 1}</td>
                    <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</td>
                    <td style={{ fontFamily: 'JetBrains Mono', fontSize: 12, color: 'var(--accent-3)' }}>{fmt(p.revenue)} đ</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div style={{ textAlign: 'right', marginTop: 8 }}>
        <button className="btn btn-ghost" onClick={load} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={13} /> Làm mới
        </button>
      </div>
    </div>
  );
}
