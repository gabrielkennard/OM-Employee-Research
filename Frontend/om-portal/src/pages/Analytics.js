import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import NotificationBell from '../components/NotificationBell';

function Analytics() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get('http://localhost:8000/api/analytics/summary')
      .then(res => {
        setData(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load analytics');
        setLoading(false);
      });
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/');
  };

  const COLORS = ['#1890ff', '#52c41a', '#faad14', '#ff4d4f', '#722ed1'];

  const priorityData = data ? [
    { name: 'P1 Critical', value: data.tickets.by_priority.P1, color: '#ff4d4f' },
    { name: 'P2 High', value: data.tickets.by_priority.P2, color: '#fa8c16' },
    { name: 'P3 Medium', value: data.tickets.by_priority.P3, color: '#1890ff' },
    { name: 'P4 Low', value: data.tickets.by_priority.P4, color: '#52c41a' },
  ] : [];

  const resolutionData = data ? [
    { name: 'AI Resolved', value: data.cases.ai_resolved, color: '#1890ff' },
    { name: 'Manual', value: data.cases.manual_resolved, color: '#52c41a' },
  ] : [];

  return (
    <div style={{ minHeight: '100vh', background: '#f0f2f5' }}>

      {/* Navbar */}
      <div className="navbar">
        <h1>📊 Analytics Dashboard</h1>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <span style={{ fontSize: '14px' }}>👤 {user.full_name || 'Admin'}</span>
          <NotificationBell username={user.username} />
          <button onClick={() => navigate('/dashboard')}>Dashboard</button>
          <button onClick={() => navigate('/tickets')}>🎫 Tickets</button>
          <button onClick={handleLogout}>Logout</button>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px', fontSize: '18px', color: '#888' }}>
          Loading analytics... 📊
        </div>
      ) : !data ? (
        <div style={{ textAlign: 'center', padding: '60px', color: '#ff4d4f' }}>
          Failed to load analytics data.
        </div>
      ) : (
        <div style={{ padding: '20px 24px' }}>

          {/* Summary stats */}
          <div style={{ display: 'flex', gap: '16px', marginBottom: '20px', flexWrap: 'wrap' }}>
            {[
              { label: 'Total Cases', value: data.cases.total, color: '#1890ff', icon: '📋' },
              { label: 'Open Cases', value: data.cases.open, color: '#ff4d4f', icon: '🔴' },
              { label: 'Resolved Cases', value: data.cases.resolved, color: '#52c41a', icon: '✅' },
              { label: 'Total Tickets', value: data.tickets.total, color: '#722ed1', icon: '🎫' },
              { label: 'SLA Breached', value: data.tickets.sla_breached, color: '#ff4d4f', icon: '⚠️' },
              { label: 'Avg Resolution', value: `${data.cases.avg_resolution_hours}h`, color: '#faad14', icon: '⏱️' },
            ].map((stat, i) => (
              <div key={i} className="card" style={{ flex: '1', minWidth: '140px', textAlign: 'center', padding: '16px' }}>
                <div style={{ fontSize: '24px', marginBottom: '4px' }}>{stat.icon}</div>
                <div style={{ fontSize: '26px', fontWeight: '700', color: stat.color }}>
                  {stat.value}
                </div>
                <div style={{ fontSize: '12px', color: '#888', marginTop: '4px' }}>
                  {stat.label}
                </div>
              </div>
            ))}
          </div>

          {/* Row 1: Daily Case Volume + Daily Ticket Volume */}
          <div style={{ display: 'flex', gap: '16px', marginBottom: '16px' }}>

            {/* Daily Cases Bar Chart */}
            <div className="card" style={{ flex: 1 }}>
              <h3 style={{ marginBottom: '16px', fontSize: '15px' }}>
                📋 Daily Case Volume (Last 7 Days)
              </h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data.daily_cases}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="cases" fill="#1890ff" radius={[4, 4, 0, 0]} name="Cases" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Daily Tickets Line Chart */}
            <div className="card" style={{ flex: 1 }}>
              <h3 style={{ marginBottom: '16px', fontSize: '15px' }}>
                🎫 Daily Ticket Volume (Last 7 Days)
              </h3>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={data.daily_tickets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="tickets"
                    stroke="#722ed1"
                    strokeWidth={2}
                    dot={{ fill: '#722ed1', r: 4 }}
                    name="Tickets"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Row 2: AI vs Manual + Priority breakdown */}
          <div style={{ display: 'flex', gap: '16px', marginBottom: '16px' }}>

            {/* AI vs Manual Pie Chart */}
            <div className="card" style={{ flex: 1 }}>
              <h3 style={{ marginBottom: '16px', fontSize: '15px' }}>
                🤖 AI vs Manual Resolution Rate
              </h3>
              {data.cases.resolved === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px', color: '#888', fontSize: '13px' }}>
                  No resolved cases yet
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={resolutionData}
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      dataKey="value"
                      label={({ name, percent }) =>
                        `${name}: ${(percent * 100).toFixed(0)}%`
                      }
                      labelLine={true}
                    >
                      {resolutionData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Ticket Priority Breakdown */}
            <div className="card" style={{ flex: 1 }}>
              <h3 style={{ marginBottom: '16px', fontSize: '15px' }}>
                🎯 Tickets by Priority
              </h3>
              {data.tickets.total === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px', color: '#888', fontSize: '13px' }}>
                  No tickets yet
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={priorityData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis type="number" tick={{ fontSize: 12 }} allowDecimals={false} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 12 }} width={80} />
                    <Tooltip />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]} name="Tickets">
                      {priorityData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Row 3: Cases by Category */}
          <div className="card">
            <h3 style={{ marginBottom: '16px', fontSize: '15px' }}>
              📂 Cases by Category
            </h3>
            {data.categories.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', color: '#888', fontSize: '13px' }}>
                No category data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data.categories}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} name="Cases">
                    {data.categories.map((_, index) => (
                      <Cell key={index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

        </div>
      )}
    </div>
  );
}

export default Analytics;