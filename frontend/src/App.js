import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, MessageSquare, Users, BookOpen } from 'lucide-react';
import Dashboard    from './pages/Dashboard';
import Chat         from './pages/Chat';
import Customers    from './pages/Customers';
import KnowledgeBase from './pages/KnowledgeBase';

const PAGE_TITLES = {
  '/':           { title: 'Dashboard',        subtitle: 'Tổng quan hệ thống phân tích hành vi khách hàng' },
  '/chat':       { title: 'Chat Tư Vấn',      subtitle: 'Trợ lý AI tư vấn dựa trên RAG + Phân tích hành vi' },
  '/customers':  { title: 'Phân Tích Khách Hàng', subtitle: 'Phân tích hành vi và dự đoán bằng Deep Learning' },
  '/knowledge':  { title: 'Knowledge Base',   subtitle: 'Quản lý tài liệu RAG cho chatbot tư vấn' },
};

function Layout() {
  const loc = useLocation();
  const { title, subtitle } = PAGE_TITLES[loc.pathname] || { title: 'E-Commerce AI', subtitle: '' };

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">S</div>
          <div>
            <div className="sidebar-logo-text">E-Commerce AI</div>
            <div className="sidebar-logo-sub">Powered by RAG + DL</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/"          end className={({isActive})=>`nav-item${isActive?' active':''}`}><LayoutDashboard size={16}/> Dashboard</NavLink>
          <NavLink to="/chat"          className={({isActive})=>`nav-item${isActive?' active':''}`}><MessageSquare size={16}/> Chat Tư Vấn</NavLink>
          <NavLink to="/customers"     className={({isActive})=>`nav-item${isActive?' active':''}`}><Users size={16}/> Phân Tích KH</NavLink>
          <NavLink to="/knowledge"     className={({isActive})=>`nav-item${isActive?' active':''}`}><BookOpen size={16}/> Knowledge Base</NavLink>
        </nav>

        <div className="sidebar-footer">
          <span className="status-dot" />Hệ thống hoạt động
        </div>
      </aside>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <header className="page-header">
          <div className="page-title">{title}</div>
          {subtitle && <div className="page-subtitle">{subtitle}</div>}
        </header>
        <main style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <Routes>
            <Route path="/"          element={<Dashboard />} />
            <Route path="/chat"      element={<Chat />} />
            <Route path="/customers" element={<Customers />} />
            <Route path="/knowledge" element={<KnowledgeBase />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout />
    </BrowserRouter>
  );
}
