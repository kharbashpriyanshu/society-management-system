import { useState, useEffect } from 'react';
import apiClient from '../api/api';
import { Sidebar } from '../components/Sidebar';
import { Navbar } from '../components/Navbar';
import { VisitorCard } from '../components/VisitorCard';
import '../styles/theme.css';
import '../styles/layout.css';
import '../styles/components.css';

export const ResidentDashboard = () => {
  const [visitors, setVisitors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const userId = localStorage.getItem('user_id');

  // Fetch user's visitors
  const fetchVisitors = async (page = 1) => {
    setLoading(true);
    try {
      const response = await apiClient.get(`/visitors/`, {
        params: { skip: (page - 1) * 10, limit: 10 },
      });
      setVisitors(response.data.visitors || []);
      setTotalPages(Math.ceil((response.data.total || 0) / 10));
      setCurrentPage(page);
      setError('');
    } catch (err) {
      setError('Failed to fetch visitors');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVisitors();
  }, []);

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
            </>
          )}
        </div>
      </div>
    </div>
  );
};
