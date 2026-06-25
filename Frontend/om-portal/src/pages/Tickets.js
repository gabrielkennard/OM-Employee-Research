import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

function Tickets() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [filterPriority, setFilterPriority] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [formMessage, setFormMessage] = useState('');

  const [newTicket, setNewTicket] = useState({
    title: '',
    description: '',
    category: '',
    priority: 'P3',
    reporter_name: user.full_name || '',
    reporter_contact: user.email || '',
    reporter_department: ''
  });

  const priorityColors = {
    P1: { bg: '#ff4d4f', label: 'P1 Critical' },
    P2: { bg: '#fa8c16', label: 'P2 High' },
    P3: { bg: '#1890ff', label: 'P3 Medium' },
    P4: { bg: '#52c41a', label: 'P4 Low' },
  };

  const statusColors = {
    open: '#ff4d4f',
    in_progress: '#faad14',
    resolved: '#52c41a',
    closed: '#888888',
  };

  const loadTickets = async () => {
    try {
      let url = 'http://localhost:8000/api/tickets/?';
      if (filterPriority) url += `priority=${filterPriority}&`;
      if (filterStatus) url += `status=${filterStatus}&`;
      const response = await axios.get(url);
      setTickets(response.data);
    } catch (err) {
      console.error('Failed to load tickets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadTickets(); }, [filterPriority, filterStatus]);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/');
  };

  const createTicket = async () => {
    if (!newTicket.title || !newTicket.description) {
      setFormMessage('❌ Title and description are required!');
      return;
    }
    try {
      const response = await axios.post('http://localhost:8000/api/tickets/', newTicket);
      setFormMessage(`✅ Ticket #${response.data.ticket_id} created! SLA: ${newTicket.priority === 'P1' ? '4hrs' : newTicket.priority === 'P2' ? '8hrs' : newTicket.priority === 'P3' ? '24hrs' : '72hrs'}`);
      loadTickets();
      setTimeout(() => {
        setShowForm(false);
        setFormMessage('');
        setNewTicket({
          title: '', description: '', category: '', priority: 'P3',
          reporter_name: user.full_name || '',
          reporter_contact: user.email || '',
          reporter_department: ''
        });
      }, 2000);
    } catch (err) {
      setFormMessage('❌ Failed to create ticket');
    }
  };

  const resolveTicket = async (ticketId, ticketTitle) => {
    const resolution = prompt(`Enter resolution for: "${ticketTitle}"`);
    if (!resolution) return;
    try {
      await axios.put(`http://localhost:8000/api/tickets/${ticketId}`, {
        status: 'resolved',
        resolution: resolution
      });
      loadTickets();
    } catch (err) {
      alert('Failed to resolve ticket');
    }
  };

  const assignTicket = async (ticketId) => {
    const assignee = prompt('Assign to (username):');
    if (!assignee) return;
    try {
      await axios.put(
        `http://localhost:8000/api/tickets/${ticketId}?changed_by=${user.username || 'admin'}`,
        { assigned_to: assignee }
      );
      loadTickets();
    } catch (err) {
      alert('Failed to assign ticket');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f0f2f5' }}>

      {/* Navbar */}
      <div className="navbar">
        <h1>🎫 Work Order Ticketing System</h1>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <span style={{ fontSize: '14px' }}>👤 {user.full_name || 'User'}</span>
          <button onClick={() => navigate('/dashboard')}>Dashboard</button>
          <button onClick={handleLogout}>Logout</button>
        </div>
      </div>

      <div style={{ padding: '20px 24px' }}>

        {/* Stats bar */}
        <div style={{ display: 'flex', gap: '16px', marginBottom: '20px' }}>
          {[
            { label: 'Total Tickets', value: tickets.length, color: '#1890ff' },
            { label: 'Open', value: tickets.filter(t => t.status === 'open').length, color: '#ff4d4f' },
            { label: 'In Progress', value: tickets.filter(t => t.status === 'in_progress').length, color: '#faad14' },
            { label: 'SLA Breached', value: tickets.filter(t => t.sla_breached).length, color: '#ff4d4f' },
            { label: 'Resolved', value: tickets.filter(t => t.status === 'resolved').length, color: '#52c41a' },
          ].map((stat, i) => (
            <div key={i} className="card" style={{ flex: 1, textAlign: 'center', padding: '16px' }}>
              <div style={{ fontSize: '28px', fontWeight: '700', color: stat.color }}>
                {stat.value}
              </div>
              <div style={{ fontSize: '12px', color: '#888', marginTop: '4px' }}>
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* Filters and Create button */}
        <div className="card" style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              value={filterPriority}
              onChange={e => setFilterPriority(e.target.value)}
              style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #d9d9d9', fontSize: '14px' }}
            >
              <option value="">All Priorities</option>
              <option value="P1">P1 Critical</option>
              <option value="P2">P2 High</option>
              <option value="P3">P3 Medium</option>
              <option value="P4">P4 Low</option>
            </select>

            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #d9d9d9', fontSize: '14px' }}
            >
              <option value="">All Status</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>

            <button
              className="btn-primary"
              style={{ width: 'auto', padding: '8px 20px', marginLeft: 'auto' }}
              onClick={() => setShowForm(true)}
            >
              + New Ticket
            </button>
          </div>
        </div>

        {/* Tickets table */}
        <div className="card">
          <h3 style={{ marginBottom: '16px' }}>🎫 Work Orders</h3>
          {loading ? <p>Loading...</p> : tickets.length === 0 ? (
            <p style={{ color: '#888' }}>No tickets found.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#fafafa', borderBottom: '2px solid #f0f0f0' }}>
                  {['ID', 'Title', 'Priority', 'Category', 'Reporter', 'Assigned To', 'SLA', 'Status', 'Actions'].map(h => (
                    <th key={h} style={{ padding: '10px 8px', textAlign: 'left', fontWeight: '600' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tickets.map(t => (
                  <tr key={t.id} style={{
                    borderBottom: '1px solid #f0f0f0',
                    background: t.sla_breached ? '#fff2f0' : 'white'
                  }}>
                    <td style={{ padding: '10px 8px' }}>#{t.id}</td>
                    <td style={{ padding: '10px 8px', maxWidth: '200px' }}>
                      <div style={{ fontWeight: '500' }}>{t.title}</div>
                      <div style={{ fontSize: '11px', color: '#888', marginTop: '2px' }}>
                        {t.description.substring(0, 50)}...
                      </div>
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <span style={{
                        background: priorityColors[t.priority]?.bg || '#888',
                        color: 'white', padding: '2px 8px',
                        borderRadius: '12px', fontSize: '11px', fontWeight: '600'
                      }}>
                        {priorityColors[t.priority]?.label || t.priority}
                      </span>
                    </td>
                    <td style={{ padding: '10px 8px' }}>{t.category || '—'}</td>
                    <td style={{ padding: '10px 8px' }}>
                      <div>{t.reporter_name}</div>
                      <div style={{ fontSize: '11px', color: '#888' }}>{t.reporter_contact}</div>
                    </td>
                    <td style={{ padding: '10px 8px' }}>{t.assigned_to || '—'}</td>
                    <td style={{ padding: '10px 8px' }}>
                      {t.sla_breached ? (
                        <span style={{ color: '#ff4d4f', fontWeight: '600', fontSize: '11px' }}>
                          ⚠️ BREACHED
                        </span>
                      ) : t.sla_deadline ? (
                        <span style={{ fontSize: '11px', color: '#888' }}>
                          {new Date(t.sla_deadline).toLocaleDateString()}
                        </span>
                      ) : '—'}
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <span style={{
                        background: statusColors[t.status] || '#888',
                        color: 'white', padding: '2px 8px',
                        borderRadius: '12px', fontSize: '11px'
                      }}>
                        {t.status}
                      </span>
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <div style={{ display: 'flex', gap: '4px', flexDirection: 'column' }}>
                        {t.status === 'open' && (
                          <button className="btn-primary" style={{ padding: '4px 8px', fontSize: '11px', width: 'auto' }}
                            onClick={() => assignTicket(t.id)}>
                            Assign
                          </button>
                        )}
                        {t.status !== 'resolved' && t.status !== 'closed' && (
                          <button className="btn-success" style={{ padding: '4px 8px', fontSize: '11px' }}
                            onClick={() => resolveTicket(t.id, t.title)}>
                            ✓ Resolve
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Create Ticket Modal */}
      {showForm && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
        }}>
          <div className="card" style={{ width: '520px', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 style={{ marginBottom: '16px' }}>🎫 Create New Work Order Ticket</h3>
            {formMessage && (
              <div className={formMessage.includes('✅') ? 'alert-success' : 'alert-error'}>
                {formMessage}
              </div>
            )}
            {[
              { label: 'Title *', key: 'title', type: 'text', placeholder: 'Brief description of the issue' },
              { label: 'Reporter Name', key: 'reporter_name', type: 'text', placeholder: 'Your name' },
              { label: 'Reporter Contact', key: 'reporter_contact', type: 'text', placeholder: 'Email or phone' },
              { label: 'Department', key: 'reporter_department', type: 'text', placeholder: 'Your department' },
              { label: 'Category', key: 'category', type: 'text', placeholder: 'e.g. Network, System, Security' },
            ].map(field => (
              <div className="form-group" key={field.key}>
                <label>{field.label}</label>
                <input
                  type={field.type}
                  placeholder={field.placeholder}
                  value={newTicket[field.key]}
                  onChange={e => setNewTicket({ ...newTicket, [field.key]: e.target.value })}
                />
              </div>
            ))}
            <div className="form-group">
              <label>Description *</label>
              <textarea
                rows={4}
                placeholder="Detailed description of the issue..."
                value={newTicket.description}
                onChange={e => setNewTicket({ ...newTicket, description: e.target.value })}
                style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #d9d9d9', fontSize: '14px' }}
              />
            </div>
            <div className="form-group">
              <label>Priority</label>
              <select
                value={newTicket.priority}
                onChange={e => setNewTicket({ ...newTicket, priority: e.target.value })}
              >
                <option value="P1">P1 — Critical (SLA: 4 hours)</option>
                <option value="P2">P2 — High (SLA: 8 hours)</option>
                <option value="P3">P3 — Medium (SLA: 24 hours)</option>
                <option value="P4">P4 — Low (SLA: 72 hours)</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button className="btn-primary" onClick={createTicket}>Create Ticket</button>
              <button className="btn-danger" onClick={() => { setShowForm(false); setFormMessage(''); }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Tickets;