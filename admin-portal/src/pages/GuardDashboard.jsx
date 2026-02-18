import { useState, useEffect } from 'react';
import apiClient from '../api/api';
import { Sidebar } from '../components/Sidebar';
import { Navbar } from '../components/Navbar';
import { VisitorCard } from '../components/VisitorCard';
import { VisitorTable } from '../components/VisitorTable';
import '../styles/theme.css';
import '../styles/layout.css';
import '../styles/components.css';

export const GuardDashboard = () => {
  const [visitors, setVisitors] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [qrValidating, setQrValidating] = useState(false);
  const [qrInput, setQrInput] = useState('');

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    purpose: '',
    resident_id: '',
  });

  // Fetch visitors
  const fetchVisitors = async (page = 1) => {
    try {
      const response = await apiClient.get('/visitors/', {
        params: { skip: (page - 1) * 10, limit: 10 },
      });
      setVisitors(response.data.visitors || []);
      setTotalPages(Math.ceil((response.data.total || 0) / 10));
      setCurrentPage(page);
    } catch (err) {
      setError('Failed to fetch visitors');
    }
  };

  useEffect(() => {
    fetchVisitors();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleCreateVisitor = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await apiClient.post('/visitors/', {
        name: formData.name,
        purpose: formData.purpose,
        resident_id: formData.resident_id,
      });

      setSuccess('Visitor created successfully!');
      setFormData({ name: '', purpose: '', resident_id: '' });
      setShowForm(false);
      await fetchVisitors(1);

      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create visitor');
    } finally {
      setLoading(false);
    }
  };

  const handleValidateQR = async () => {
    if (!qrInput.trim()) {
      setError('Please enter a QR code or visitor ID');
      return;
    }

    setQrValidating(true);
    setError('');
    setSuccess('');

    try {
      const response = await apiClient.post('/visitors/validate-qr', null, {
        params: { qr_data: qrInput },
      });
      setSuccess(response.data.message || 'QR validated successfully');
      setQrInput('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid QR code');
    } finally {
      setQrValidating(false);
    }
  };

  const handleManualEntry = async (visitorId) => {
    try {
      const response = await apiClient.put(`/visitors/${visitorId}/manual-entry`);
      setSuccess(response.data.message || 'Visitor entry recorded');
      await fetchVisitors(currentPage);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to record entry');
    }
  };

  const handleManualExit = async (visitorId) => {
    try {
      const response = await apiClient.put(`/visitors/${visitorId}/manual-exit`);
      setSuccess(response.data.message || 'Visitor exit recorded');
      await fetchVisitors(currentPage);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to record exit');
    }
  };

  return (
    <div className="app-container">
      <Sidebar />
      <div className="main-content">
        <Navbar title="Guard Dashboard" />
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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-lg)', marginBottom: 'var(--spacing-xl)' }}>
            {/* Create Visitor Card */}
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">➕ Create Visitor</h3>
              </div>
              <div className="card-body">
                {!showForm ? (
                  <button
                    className="btn btn-primary"
                    onClick={() => setShowForm(true)}
                  >
                    Open Form
                  </button>
                ) : (
                  <form onSubmit={handleCreateVisitor}>
                    <div className="form-group">
                      <label className="form-label">
                        Visitor Name <span className="form-required">*</span>
                      </label>
                      <input
                        type="text"
                        name="name"
                        className="form-input"
                        value={formData.name}
                        onChange={handleInputChange}
                        required
                        placeholder="John Doe"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">
                        Purpose <span className="form-required">*</span>
                      </label>
                      <input
                        type="text"
                        name="purpose"
                        className="form-input"
                        value={formData.purpose}
                        onChange={handleInputChange}
                        required
                        placeholder="Meeting, Delivery, etc."
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">
                        Resident ID <span className="form-required">*</span>
                      </label>
                      <input
                        type="number"
                        name="resident_id"
                        className="form-input"
                        value={formData.resident_id}
                        onChange={handleInputChange}
                        required
                        placeholder="1"
                      />
                    </div>

                    <div style={{ display: 'flex', gap: 'var(--spacing-md)' }}>
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={loading}
                        style={{ flex: 1 }}
                      >
                        {loading ? '⏳ Creating...' : 'Create'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => setShowForm(false)}
                        style={{ flex: 1 }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>

            {/* QR Validation Card */}
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">📱 QR Code Validation</h3>
              </div>
              <div className="card-body">
                <label className="form-label">Scan QR or Enter ID</label>
                <input
                  type="text"
                  className="form-input"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Scan here..."
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      handleValidateQR();
                    }
                  }}
                />
                <button
                  className="btn btn-secondary"
                  onClick={handleValidateQR}
                  disabled={qrValidating}
                  style={{ marginTop: 'var(--spacing-md)', width: '100%' }}
                >
                  {qrValidating ? '⏳ Validating...' : 'Validate'}
                </button>
              </div>
            </div>
          </div>

          {/* Visitors Table */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">📋 All Visitors</h3>
            </div>
            <div className="card-body">
              <VisitorTable
                visitors={visitors}
                onManualEntry={handleManualEntry}
                onManualExit={handleManualExit}
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(page) => fetchVisitors(page)}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
