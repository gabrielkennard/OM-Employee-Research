import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';

function NotificationBell({ username }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);

  // Fetch notifications every 30 seconds
  const fetchNotifications = async () => {
    if (!username) return;
    try {
      const [notifsRes, countRes] = await Promise.all([
        axios.get(`http://localhost:8000/api/notifications/${username}`),
        axios.get(`http://localhost:8000/api/notifications/${username}/count`)
      ]);
      setNotifications(notifsRes.data);
      setUnreadCount(countRes.data.unread_count);
    } catch (err) {
      console.error('Failed to fetch notifications');
    }
  };

  useEffect(() => {
    fetchNotifications();
    // Poll every 30 seconds
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [username]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAsRead = async (notifId) => {
    try {
      await axios.put(`http://localhost:8000/api/notifications/${notifId}/read`);
      fetchNotifications();
    } catch (err) {
      console.error('Failed to mark as read');
    }
  };

  const markAllRead = async () => {
    try {
      await axios.put(`http://localhost:8000/api/notifications/${username}/read-all`);
      fetchNotifications();
    } catch (err) {
      console.error('Failed to mark all as read');
    }
  };

  const notifIcons = {
    ticket_assigned: '🎫',
    ticket_resolved: '✅',
    case_resolved: '✅',
    sla_breach: '⚠️',
    ticket_created: '🆕',
  };

  const timeAgo = (dateStr) => {
    const now = new Date();
    const date = new Date(dateStr);
    const diff = Math.floor((now - date) / 1000);
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative' }}>

      {/* Bell button */}
      <button
        onClick={() => setShowDropdown(!showDropdown)}
        style={{
          background: 'transparent',
          border: '1px solid white',
          color: 'white',
          padding: '6px 12px',
          borderRadius: '4px',
          cursor: 'pointer',
          position: 'relative',
          fontSize: '16px'
        }}
      >
        🔔
        {/* Unread badge */}
        {unreadCount > 0 && (
          <span style={{
            position: 'absolute',
            top: '-6px',
            right: '-6px',
            background: '#ff4d4f',
            color: 'white',
            borderRadius: '50%',
            width: '18px',
            height: '18px',
            fontSize: '11px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: '700'
          }}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {showDropdown && (
        <div style={{
          position: 'absolute',
          top: '40px',
          right: '0',
          width: '340px',
          background: 'white',
          borderRadius: '10px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
          zIndex: 9999,
          overflow: 'hidden'
        }}>
          {/* Header */}
          <div style={{
            padding: '12px 16px',
            borderBottom: '1px solid #f0f0f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#fafafa'
          }}>
            <span style={{ fontWeight: '600', fontSize: '14px', color: '#333' }}>
              🔔 Notifications {unreadCount > 0 && (
                <span style={{
                  background: '#ff4d4f', color: 'white',
                  borderRadius: '12px', padding: '1px 8px',
                  fontSize: '11px', marginLeft: '4px'
                }}>
                  {unreadCount} new
                </span>
              )}
            </span>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                style={{
                  background: 'none', border: 'none',
                  color: '#1890ff', fontSize: '12px',
                  cursor: 'pointer', padding: '2px 6px'
                }}
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Notification list */}
          <div style={{ maxHeight: '360px', overflowY: 'auto' }}>
            {notifications.length === 0 ? (
              <div style={{
                padding: '32px 16px', textAlign: 'center',
                color: '#888', fontSize: '13px'
              }}>
                No notifications yet 🎉
              </div>
            ) : (
              notifications.map(notif => (
                <div
                  key={notif.id}
                  onClick={() => !notif.is_read && markAsRead(notif.id)}
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid #f5f5f5',
                    background: notif.is_read ? 'white' : '#e8f4ff',
                    cursor: notif.is_read ? 'default' : 'pointer',
                    transition: 'background 0.2s'
                  }}
                >
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                    <span style={{ fontSize: '20px', marginTop: '2px' }}>
                      {notifIcons[notif.notification_type] || '📢'}
                    </span>
                    <div style={{ flex: 1 }}>
                      <div style={{
                        fontWeight: notif.is_read ? '400' : '600',
                        fontSize: '13px',
                        color: '#333',
                        marginBottom: '2px'
                      }}>
                        {notif.title}
                      </div>
                      <div style={{
                        fontSize: '12px', color: '#666',
                        lineHeight: '1.4', marginBottom: '4px'
                      }}>
                        {notif.message}
                      </div>
                      <div style={{ fontSize: '11px', color: '#aaa' }}>
                        {timeAgo(notif.created_at)}
                        {!notif.is_read && (
                          <span style={{
                            marginLeft: '8px', background: '#1890ff',
                            color: 'white', borderRadius: '8px',
                            padding: '1px 6px', fontSize: '10px'
                          }}>
                            NEW
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div style={{
            padding: '10px 16px',
            borderTop: '1px solid #f0f0f0',
            textAlign: 'center',
            background: '#fafafa'
          }}>
            <span style={{ fontSize: '12px', color: '#888' }}>
              Showing last 20 notifications
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;