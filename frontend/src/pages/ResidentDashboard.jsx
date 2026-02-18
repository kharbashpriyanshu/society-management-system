import { useState, useEffect } from 'react';
import apiClient from '../api/api';
import { Sidebar } from '../components/Sidebar';
import { Navbar } from '../components/Navbar';
import { VisitorCard } from '../components/VisitorCard';
import '../styles/theme.css';
import '../styles/layout.css';
import '../styles/components.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export const ResidentDashboard = () => {
  const [visitors, setVisitors] = useState([]);
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Fetch user's visitors
  const fetchVisitors = async (page = 1) => {
    setLoading(true);
    try {
      const response = await apiClient.get(`/visitors/`, {
        params: { skip: (page - 1) * 10, limit: 10 },
      });
      const visitorList = Array.isArray(response.data) ? response.data : response.data.visitors || [];
      setVisitors(visitorList);
      const total = Array.isArray(response.data) ? visitorList.length : response.data.total || visitorList.length;
      setTotalPages(Math.max(1, Math.ceil(total / 10)));
      setCurrentPage(page);
      setError('');
    } catch (err) {
      setError('Failed to fetch visitors');
    } finally {
      setLoading(false);
    }
  };

  const fetchNotices = async () => {
    try {
      const response = await apiClient.get('/notices');
      setNotices(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      console.error('Failed to fetch notices:', err);
    }
  };

  useEffect(() => {
    fetchVisitors();
    fetchNotices();
  }, []);

  const handleMarkNoticeRead = async (noticeId) => {
    try {
      await apiClient.post(`/notices/${noticeId}/mark-read`);
      await fetchNotices();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to mark notice as read');
    }
  };

  const handleApprove = async (visitorId) => {
    try {
      await apiClient.put(`/visitors/${visitorId}/approve`);
      setSuccess('Visitor approved!');
      fetchVisitors(currentPage);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError('Failed to approve visitor');
    }
  };

  return (
    <div className="app-container">
      <Sidebar />
      <div className="main-content">
        <Navbar title="Resident Dashboard" />
        <div className="content-area">
          {error && (
            <div className="alert alert-error" style={{ marginBottom: 'var(--spacing-lg)' }}>
              ⚠️ {error}
            </div>
          )}
          {success && (
            <div className="alert alert-success" style={{ marginBottom: 'var(--spacing-lg)' }}>
              ✅ {success}
            </div>
          )}

          {loading ? (
            <div style={{ textAlign: 'center', padding: 'var(--spacing-xl)' }}>
              <div className="loader"></div>
              <p style={{ marginTop: 'var(--spacing-lg)' }}>Loading visitors...</p>
            </div>
          ) : (
            <>
              {visitors && visitors.length > 0 ? (
                <>
                  <div className="grid grid-2" style={{ marginBottom: 'var(--spacing-lg)' }}>
                    {visitors.map((visitor) => (
                      <VisitorCard
                        key={visitor.id}
                        visitor={visitor}
                        onApprove={handleApprove}
                        isResident={true}
                      />
                    ))}
                  </div>

                  {totalPages > 1 && (
                    <div style={{
                      display: 'flex',
                      justifyContent: 'center',
                      gap: '8px',
                      marginTop: 'var(--spacing-lg)',
                    }}>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => fetchVisitors(currentPage - 1)}
                        disabled={currentPage === 1}
                      >
                        Previous
                      </button>
                      <span style={{
                        display: 'flex',
                        alignItems: 'center',
                        padding: '0 var(--spacing-md)',
                        fontSize: 'var(--font-size-base)',
                        fontWeight: '500',
                      }}>
                        Page {currentPage} of {totalPages}
                      </span>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => fetchVisitors(currentPage + 1)}
                        disabled={currentPage === totalPages}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="card" style={{ textAlign: 'center', padding: 'var(--spacing-xl)' }}>
                  <p style={{ fontSize: 'var(--font-size-lg)', color: 'var(--color-text-light)' }}>
                    No visitors yet
                  </p>
                </div>
              )}

              <div className="card" style={{ marginTop: 'var(--spacing-xl)' }}>
                <div className="card-header">
                  <h3 className="card-title">📢 Notice Board</h3>
                </div>
                <div className="card-body" style={{ display: 'grid', gap: 'var(--spacing-md)' }}>
                  {notices.length === 0 ? (
                    <p style={{ color: 'var(--color-text-light)' }}>No active notices.</p>
                  ) : (
                    notices.map((notice) => (
                      <div key={notice.id} className="card" style={{ margin: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                          <strong>
                            {notice.title}
                            {notice.is_pinned && <span className="badge badge-primary" style={{ marginLeft: '8px' }}>Pinned</span>}
                          </strong>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <span style={{ color: 'var(--color-text-light)', fontSize: 'var(--font-size-sm)' }}>
                              {notice.expiry_date ? `Expires: ${new Date(notice.expiry_date).toLocaleString()}` : 'No expiry'}
                            </span>
                            <span className={`badge ${notice.is_read ? 'badge-success' : 'badge-warning'}`}>
                              {notice.is_read ? 'Read' : 'Unread'}
                            </span>
                          </div>
                        </div>
                        <p style={{ marginTop: '8px', whiteSpace: 'pre-wrap' }}>{notice.content}</p>
                        <div style={{ color: 'var(--color-text-light)', fontSize: 'var(--font-size-sm)' }}>
                          Read Count: {notice.read_count || 0}
                        </div>
                        {notice.attachment_path && (
                          <a
                            href={`${API_BASE_URL}/${notice.attachment_path.replace(/^\/+/, '')}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            View PDF attachment
                          </a>
                        )}
                        {!notice.is_read && (
                          <button className="btn btn-outline btn-sm" style={{ marginTop: '8px' }} onClick={() => handleMarkNoticeRead(notice.id)}>
                            Mark as Read
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
