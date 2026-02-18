import { useState, useEffect } from 'react';
import apiClient from '../api/api';
import { Sidebar } from '../components/Sidebar';
import { Navbar } from '../components/Navbar';
import { VisitorCard } from '../components/VisitorCard';
import { VisitorTable } from '../components/VisitorTable';
import '../styles/theme.css';
import '../styles/layout.css';
import '../styles/components.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export const GuardDashboard = () => {
  const [visitors, setVisitors] = useState([]);
  const [residents, setResidents] = useState([]);
  const [notices, setNotices] = useState([]);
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
    phone_number: '',
    id_proof: '',
    purpose: '',
    resident_id: '',
    id_proof_image: null,
    comments: '',
  });

  // Fetch residents for dropdown
  const fetchResidents = async () => {
    try {
      const response = await apiClient.get('/manager/residents');
      // Handle both formats: {residents: [...]} or {data: [...]}
      const residentsList = response.data.residents || response.data.data || [];
      console.log('Residents fetched:', residentsList);
      setResidents(residentsList);
    } catch (err) {
      console.error('Failed to fetch residents:', err);
      setError('Failed to load residents. Please refresh the page.');
    }
  };

  // Fetch visitors
  const fetchVisitors = async (page = 1) => {
    try {
      const response = await apiClient.get('/visitors/', {
        params: { skip: (page - 1) * 10, limit: 10 },
      });
      // Backend returns array directly
      setVisitors(Array.isArray(response.data) ? response.data : response.data.visitors || []);
      setCurrentPage(page);
    } catch (err) {
      setError('Failed to fetch visitors');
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
    fetchResidents();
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

  const handleInputChange = (e) => {
    const { name, value, type, files } = e.target;
    
    // Handle file uploads
    if (type === 'file') {
      setFormData((prev) => ({
        ...prev,
        [name]: files?.[0] || null,
      }));
      return;
    }
    
    // Phone number auto-formatting
    if (name === 'phone_number') {
      // Only allow digits, +, -, spaces, and parentheses
      let cleaned = value.replace(/[^\d+\-\s()]/g, '');
      
      // If it starts with just digits, prepend +91
      if (cleaned.length > 0 && !cleaned.startsWith('+')) {
        // Remove any leading zeros and prepend +91
        cleaned = cleaned.replace(/^0+/, '');
        cleaned = '+91' + cleaned;
      }
      
      setFormData((prev) => ({
        ...prev,
        [name]: cleaned,
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }));
    }
  };

  // Validate phone number
  const isValidPhoneNumber = (phone) => {
    // Check for international format: +[country code][digits]
    const internationalFormat = /^\+\d{1,3}\d{5,14}$/;
    // Check for India format: +91[digits] or 10 digit Indian number
    const indiaFormat = /^(\+91|0)?[6-9]\d{9}$/;
    
    // Clean phone for India validation
    const cleanedPhone = phone.replace(/[-()\s]/g, '');
    
    return internationalFormat.test(cleanedPhone) || indiaFormat.test(phone);
  };

  const handleCreateVisitor = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    // Validate phone number
    if (!isValidPhoneNumber(formData.phone_number)) {
      setError('❌ Phone number must be valid (Indian: +91XXXXXXXXXX or International: +CC#########)');
      setLoading(false);
      return;
    }

    // Validate resident or society is selected
    if (!formData.resident_id) {
      setError('❌ Please select a resident or society');
      setLoading(false);
      return;
    }

    try {
      // Create FormData for multipart/form-data submission
      const formDataToSend = new FormData();
      formDataToSend.append('name', formData.name);
      formDataToSend.append('phone_number', formData.phone_number);
      formDataToSend.append('id_proof', formData.id_proof);
      formDataToSend.append('purpose', formData.purpose);
      formDataToSend.append('resident_id', formData.resident_id);
      if (formData.comments) {
        formDataToSend.append('comments', formData.comments);
      }
      
      // Add file if selected
      if (formData.id_proof_image) {
        formDataToSend.append('id_proof_image', formData.id_proof_image);
      }

      const response = await apiClient.post('/visitors/', formDataToSend, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setSuccess('✅ Visitor registered successfully!');
      setFormData({ name: '', phone_number: '', id_proof: '', purpose: '', resident_id: '', id_proof_image: null, comments: '' });
      setShowForm(false);
      await fetchVisitors(1);

      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      const errorMsg = err.response?.data?.detail || 'Failed to create visitor';
      if (errorMsg.includes('Resident')) {
        setError('❌ Resident DNE (Does Not Exist) - Please select a valid resident');
      } else {
        setError('❌ ' + errorMsg);
      }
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
                        Phone Number <span className="form-required">*</span>
                      </label>
                      <input
                        type="tel"
                        name="phone_number"
                        className="form-input"
                        value={formData.phone_number}
                        onChange={handleInputChange}
                        required
                        placeholder="+91 XXXXXXXXXX (India) or +CC # (International)"
                      />
                      <small style={{ color: 'var(--color-text-light)', marginTop: '4px', display: 'block' }}>
                        💡 Enter Indian number (10 digits) for +91 format, or international with country code
                      </small>
                    </div>

                    <div className="form-group">
                      <label className="form-label">
                        ID Proof <span className="form-required">*</span>
                      </label>
                      <select
                        name="id_proof"
                        className="form-select"
                        value={formData.id_proof}
                        onChange={handleInputChange}
                        required
                      >
                        <option value="">-- Select ID Type --</option>
                        <option value="Aadhar">Aadhar</option>
                        <option value="Passport">Passport</option>
                        <option value="Driver License">Driver License</option>
                        <option value="Voter ID">Voter ID</option>
                        <option value="PAN Card">PAN Card</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">
                        ID Proof Image/Document <span style={{ color: 'var(--color-text-light)', fontSize: 'var(--font-size-sm)' }}>(Optional)</span>
                      </label>
                      <input
                        type="file"
                        name="id_proof_image"
                        className="form-input"
                        onChange={handleInputChange}
                        accept="image/*,.pdf"
                        title="Upload a photo or scan of the ID proof (JPG, PNG, PDF)"
                      />
                      <small style={{ color: 'var(--color-text-light)', marginTop: '4px', display: 'block' }}>
                        📸 Accepted formats: JPG, PNG, PDF
                      </small>
                      {formData.id_proof_image && (
                        <small style={{ color: 'var(--color-success)', marginTop: '4px', display: 'block' }}>
                          ✅ File selected: {formData.id_proof_image.name}
                        </small>
                      )}
                    </div>

                    <div className="form-group">
                      <label className="form-label">
                        Purpose <span className="form-required">*</span>
                      </label>
                      <select
                        name="purpose"
                        className="form-select"
                        value={formData.purpose}
                        onChange={handleInputChange}
                        required
                      >
                        <option value="">-- Select Purpose --</option>
                        <option value="Meeting">Meeting</option>
                        <option value="Food Delivery">Food Delivery</option>
                        <option value="Package Delivery">Package Delivery</option>
                        <option value="Maintenance">Maintenance</option>
                        <option value="Repair">Repair</option>
                        <option value="Personal Visit">Personal Visit</option>
                        <option value="Sales">Sales</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">
                        Select Destination <span className="form-required">*</span>
                      </label>
                      <select
                        name="resident_id"
                        className="form-select"
                        value={formData.resident_id}
                        onChange={handleInputChange}
                        required
                      >
                        <option value="">-- Select Resident or Society --</option>
                        <option value="society">🏢 Society (General Visit)</option>
                        {residents.length > 0 && (
                          <optgroup label="Residents">
                            {residents.map((resident) => (
                              <option key={resident.id} value={resident.id}>
                                {resident.name} ({resident.email})
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">
                        Comments / Suspicious Activity <span style={{ color: 'var(--color-text-light)', fontSize: 'var(--font-size-sm)' }}>(Optional)</span>
                      </label>
                      <textarea
                        name="comments"
                        className="form-input"
                        value={formData.comments}
                        onChange={handleInputChange}
                        placeholder="Note any suspicious behavior or additional details..."
                        rows="3"
                        style={{ resize: 'vertical' }}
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

          {/* Notice Board */}
          <div className="card" style={{ marginBottom: 'var(--spacing-xl)' }}>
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
