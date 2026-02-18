import { useEffect, useState } from 'react';
import apiClient from '../api/api';
import { Sidebar } from '../components/Sidebar';
import { Navbar } from '../components/Navbar';
import '../styles/theme.css';
import '../styles/layout.css';
import '../styles/components.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

const formatDate = (v) => (v ? new Date(v).toLocaleString() : '-');
const toLocal = (v) => (v ? new Date(v).toISOString().slice(0, 16) : '');
const formatDateOnly = (v) => (v ? new Date(v).toLocaleDateString() : '-');
const attachmentUrl = (p) => (p ? `${API_BASE_URL}/${p.replace(/^\/+/, '')}` : '');

export const SocietyManagerDashboard = () => {
  const role = localStorage.getItem('user_role');
  const userId = localStorage.getItem('user_id');
  const societyId = localStorage.getItem('society_id');

  const [activeTab, setActiveTab] = useState('users');
  const [maintenanceSubTab, setMaintenanceSubTab] = useState('generate-bills');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Existing state
  const [users, setUsers] = useState([]);
  const [visitors, setVisitors] = useState([]);
  const [stats, setStats] = useState({});
  const [alerts, setAlerts] = useState([]);
  const [notices, setNotices] = useState([]);
  const [societies, setSocieties] = useState([]);
  const [societyName, setSocietyName] = useState('');

  // Maintenance & Billing state
  const [maintenanceList, setMaintenanceList] = useState([]);
  const [bills, setBills] = useState([]);
  const [defaulters, setDefaulters] = useState([]);
  const [financialSummary, setFinancialSummary] = useState(null);
  const [showMaintenanceForm, setShowMaintenanceForm] = useState(false);
  const [showBillForm, setShowBillForm] = useState(false);
  const [maintenanceForm, setMaintenanceForm] = useState({
    title: '',
    description: '',
    assigned_to_name: '',
    assigned_to_contact: '',
    assigned_to_email: '',
    start_date: '',
    end_date: '',
    amount: '',
  });
  const [billForm, setBillForm] = useState({
    bill_amount: '',
    due_date: '',
    bill_month: new Date().getMonth() + 1,
    bill_year: new Date().getFullYear(),
    maintenance_id: '',
  });
  const [paymentForm, setPaymentForm] = useState({
    bill_id: '',
    amount_paid: '',
    payment_method: 'online',
    transaction_id: '',
    notes: '',
  });

  const [showUserForm, setShowUserForm] = useState(false);
  const [showNoticeForm, setShowNoticeForm] = useState(false);
  const [editNotice, setEditNotice] = useState(null);
  const [alertSocietyFilter, setAlertSocietyFilter] = useState('');
  const [noticeSocietyFilter, setNoticeSocietyFilter] = useState('');

  const [userForm, setUserForm] = useState({ name: '', email: '', password: '', role: 'resident', otp: '' });
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [verificationToken, setVerificationToken] = useState('');
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    content: '',
    expiry_date: '',
    is_pinned: false,
    attachment: null,
    remove_attachment: false,
    society_id: '',
    send_email_notification: true,
  });

  const roleOptions = role === 'admin'
    ? [{ value: 'guard', label: 'Guard' }, { value: 'resident', label: 'Resident' }, { value: 'society_manager', label: 'Society Manager' }]
    : [{ value: 'guard', label: 'Guard' }, { value: 'resident', label: 'Resident' }];

  const fetchSocieties = async () => {
    if (role !== 'admin') return;
    const res = await apiClient.get('/admin/societies');
    setSocieties(Array.isArray(res.data) ? res.data : []);
  };

  const fetchMain = async () => {
    const [u, v, s] = await Promise.all([
      apiClient.get('/manager/users'),
      apiClient.get('/manager/visitors'),
      apiClient.get('/manager/statistics'),
    ]);
    setUsers(u.data.users || []);
    setVisitors(v.data.visitors || []);
    setStats(s.data || {});
    setSocietyName(s.data?.society_name || '');
  };

  const fetchAlerts = async () => {
    const params = role === 'admin' && alertSocietyFilter ? { society_id: Number(alertSocietyFilter) } : {};
    const res = await apiClient.get('/manager/security-alerts', { params });
    setAlerts(Array.isArray(res.data?.alerts) ? res.data.alerts : []);
  };

  const fetchNotices = async () => {
    const params = { include_expired: true };
    if (role === 'admin' && noticeSocietyFilter) params.society_id = Number(noticeSocietyFilter);
    const res = await apiClient.get('/notices', { params });
    setNotices(Array.isArray(res.data) ? res.data : []);
  };

  const fetchMaintenanceTasks = async () => {
    try {
      const params = {};
      if (role === 'admin' && activeTab === 'maintenance') {
        // For admin, could filter by society if needed
      }
      const res = await apiClient.get('/maintenance/list', { params });
      setMaintenanceList(Array.isArray(res.data?.maintenance_tasks) ? res.data.maintenance_tasks : []);
    } catch (e) {
      console.error('Failed to fetch maintenance:', e);
    }
  };

  const fetchMaintenanceBills = async () => {
    try {
      const res = await apiClient.get('/maintenance/bills/list');
      setBills(Array.isArray(res.data?.bills) ? res.data.bills : []);
    } catch (e) {
      console.error('Failed to fetch bills:', e);
    }
  };

  const fetchDefaulters = async () => {
    try {
      const res = await apiClient.get('/maintenance/defaulters');
      setDefaulters(Array.isArray(res.data?.defaulters) ? res.data.defaulters : []);
    } catch (e) {
      console.error('Failed to fetch defaulters:', e);
    }
  };

  const fetchFinancialSummary = async () => {
    try {
      const res = await apiClient.get('/maintenance/summary/financial');
      setFinancialSummary(res.data?.summary || null);
    } catch (e) {
      console.error('Failed to fetch financial summary:', e);
    }
  };

  const fetchAll = async () => {
    setLoading(true);
    try {
      await Promise.all([fetchMain(), fetchAlerts(), fetchNotices(), fetchSocieties()]);
      // Fetch maintenance data if on maintenance tab
      if (activeTab === 'maintenance') {
        await Promise.all([fetchMaintenanceTasks(), fetchMaintenanceBills(), fetchDefaulters(), fetchFinancialSummary()]);
      }
      setError('');
    } catch (e) {
      setError(e.response?.data?.detail || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, [alertSocietyFilter, noticeSocietyFilter, activeTab]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!emailVerified || !verificationToken) {
      setError('Please verify email with OTP before creating user');
      return;
    }
    try {
      await apiClient.post('/manager/users/create', {
        name: userForm.name,
        email: userForm.email,
        password: userForm.password,
        role: userForm.role,
        otp_verification_token: verificationToken,
      });
      setSuccess('User created');
      setUserForm({ name: '', email: '', password: '', role: 'resident', otp: '' });
      setOtpSent(false);
      setEmailVerified(false);
      setVerificationToken('');
      setShowUserForm(false);
      await fetchMain();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create user');
    }
  };

  const handleSendOtp = async () => {
    if (!userForm.email) {
      setError('Enter email first');
      return;
    }

    try {
      setOtpSending(true);
      await apiClient.post('/manager/users/send-otp', { email: userForm.email });
      setOtpSent(true);
      setEmailVerified(false);
      setVerificationToken('');
      setSuccess('OTP sent to email');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to send OTP');
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!userForm.email || !userForm.otp) {
      setError('Enter email and OTP');
      return;
    }

    try {
      setOtpVerifying(true);
      const res = await apiClient.post('/manager/users/verify-otp', {
        email: userForm.email,
        otp: userForm.otp,
      });
      setVerificationToken(res.data.verification_token || '');
      setEmailVerified(true);
      setSuccess('Email verified');
    } catch (err) {
      setEmailVerified(false);
      setVerificationToken('');
      setError(err.response?.data?.detail || 'OTP verification failed');
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm('Delete user?')) return;
    try {
      await apiClient.delete(`/manager/users/${id}`);
      setSuccess('User deleted');
      await fetchMain();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete user');
    }
  };

  const handleApproveSocietyVisit = async (id) => {
    try {
      await apiClient.put(`/visitors/${id}/approve`);
      setSuccess('Society visit approved');
      await Promise.all([fetchMain(), fetchAlerts()]);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to approve');
    }
  };

  const handleBlacklist = async (visitor) => {
    try {
      if (visitor.is_blacklisted) {
        await apiClient.put(`/visitors/${visitor.id}/blacklist`, { is_blacklisted: false, reason: '' });
        setSuccess('Removed from blacklist');
      } else {
        const reason = window.prompt('Enter blacklist reason');
        if (!reason || !reason.trim()) return;
        await apiClient.put(`/visitors/${visitor.id}/blacklist`, { is_blacklisted: true, reason: reason.trim() });
        setSuccess('Visitor blacklisted');
      }
      await Promise.all([fetchMain(), fetchAlerts()]);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update blacklist');
    }
  };

  const resetNotice = () => {
    setEditNotice(null);
    setNoticeForm({
      title: '',
      content: '',
      expiry_date: '',
      is_pinned: false,
      attachment: null,
      remove_attachment: false,
      society_id: '',
      send_email_notification: true,
    });
  };

  const buildNoticePayload = () => {
    const fd = new FormData();
    fd.append('title', noticeForm.title.trim());
    fd.append('content', noticeForm.content.trim());
    fd.append('is_pinned', String(Boolean(noticeForm.is_pinned)));
    fd.append('remove_attachment', String(Boolean(noticeForm.remove_attachment)));
    fd.append('send_email_notification', String(Boolean(noticeForm.send_email_notification)));
    if (noticeForm.expiry_date || editNotice) fd.append('expiry_date', noticeForm.expiry_date || '');
    if (role === 'admin' && noticeForm.society_id) fd.append('society_id', noticeForm.society_id);
    if (noticeForm.attachment) fd.append('attachment', noticeForm.attachment);
    return fd;
  };

  const handleNoticeSubmit = async (e) => {
    e.preventDefault();
    if (role === 'admin' && !noticeForm.society_id) {
      setError('Select a society');
      return;
    }
    try {
      if (editNotice) {
        await apiClient.put(`/notices/${editNotice.id}`, buildNoticePayload(), { headers: { 'Content-Type': 'multipart/form-data' } });
        setSuccess('Notice updated');
      } else {
        await apiClient.post('/notices', buildNoticePayload(), { headers: { 'Content-Type': 'multipart/form-data' } });
        setSuccess('Notice posted');
      }
      setShowNoticeForm(false);
      resetNotice();
      await fetchNotices();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save notice');
    }
  };

  const handleEditNotice = (n) => {
    setEditNotice(n);
    setShowNoticeForm(true);
    setNoticeForm({
      title: n.title || '',
      content: n.content || '',
      expiry_date: toLocal(n.expiry_date),
      is_pinned: Boolean(n.is_pinned),
      attachment: null,
      remove_attachment: false,
      society_id: n.society_id ? String(n.society_id) : '',
      send_email_notification: false,
    });
  };

  const handleDeleteNotice = async (id) => {
    if (!window.confirm('Delete this notice?')) return;
    try {
      await apiClient.delete(`/notices/${id}`);
      setSuccess('Notice deleted');
      await fetchNotices();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete notice');
    }
  };

  const handlePinNotice = async (n) => {
    try {
      const fd = new FormData();
      fd.append('is_pinned', String(!n.is_pinned));
      await apiClient.put(`/notices/${n.id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      await fetchNotices();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to toggle pin');
    }
  };

  const handleSendNoticeEmail = async (noticeId) => {
    try {
      const res = await apiClient.post(`/notices/${noticeId}/send-email`);
      const sent = res.data?.sent ?? 0;
      const failed = res.data?.failed ?? 0;
      setSuccess(`Notice email sent: ${sent}, failed: ${failed}`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to send notice email');
    }
  };

  const handleViewReadReceipts = async (noticeId) => {
    try {
      const res = await apiClient.get(`/notices/${noticeId}/read-receipts`);
      const receipts = res.data?.receipts || [];
      if (receipts.length === 0) {
        window.alert('No resident/guard has marked this notice as read yet.');
        return;
      }
      const text = receipts
        .map((item) => `${item.name} (${item.role}) - ${formatDate(item.read_at)}`)
        .join('\n');
      window.alert(text);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to fetch read receipts');
    }
  };

  const handleAcknowledgeAlert = async (alertKey) => {
    try {
      const payload = { alert_key: alertKey };
      if (role === 'admin' && alertSocietyFilter) {
        payload.society_id = Number(alertSocietyFilter);
      }
      await apiClient.post('/manager/security-alerts/acknowledge', payload);
      setSuccess('Alert acknowledged');
      await fetchAlerts();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to acknowledge alert');
    }
  };

  // ===== MAINTENANCE HANDLERS =====

  const handleCreateMaintenance = async (e) => {
    e.preventDefault();
    if (!maintenanceForm.title || !maintenanceForm.assigned_to_name || !maintenanceForm.start_date || !maintenanceForm.end_date || !maintenanceForm.amount) {
      setError('Please fill all required fields');
      return;
    }
    try {
      setLoading(true);
      await apiClient.post('/maintenance/create', {
        ...maintenanceForm,
        amount: parseFloat(maintenanceForm.amount),
        society_id: parseInt(societyId || role === 'admin' ? societies[0]?.id : societyId),
      });
      setSuccess('Maintenance task created');
      setMaintenanceForm({
        title: '',
        description: '',
        assigned_to_name: '',
        assigned_to_contact: '',
        assigned_to_email: '',
        start_date: '',
        end_date: '',
        amount: '',
      });
      setShowMaintenanceForm(false);
      await fetchMaintenanceTasks();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create maintenance');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateBills = async (e) => {
    e.preventDefault();
    if (!billForm.bill_amount || !billForm.due_date) {
      setError('Please fill all bill fields');
      return;
    }
    try {
      setLoading(true);
      const response = await apiClient.post('/maintenance/bills/generate', {
        society_id: parseInt(societyId || societies[0]?.id),
        bill_amount: parseFloat(billForm.bill_amount),
        due_date: billForm.due_date,
        bill_month: parseInt(billForm.bill_month),
        bill_year: parseInt(billForm.bill_year),
        maintenance_id: billForm.maintenance_id ? parseInt(billForm.maintenance_id) : null,
      });
      setSuccess(`${response.data?.bills_created || 0} bills generated successfully`);
      setBillForm({
        bill_amount: '',
        due_date: '',
        bill_month: new Date().getMonth() + 1,
        bill_year: new Date().getFullYear(),
        maintenance_id: '',
      });
      setShowBillForm(false);
      await fetchMaintenanceBills();
      await fetchDefaulters();
      await fetchFinancialSummary();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to generate bills');
    } finally {
      setLoading(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!paymentForm.bill_id || !paymentForm.amount_paid) {
      setError('Please select bill and enter amount');
      return;
    }
    try {
      setLoading(true);
      await apiClient.post('/maintenance/payments/record', {
        bill_id: parseInt(paymentForm.bill_id),
        amount_paid: parseFloat(paymentForm.amount_paid),
        payment_method: paymentForm.payment_method,
        transaction_id: paymentForm.transaction_id,
        notes: paymentForm.notes,
      });
      setSuccess('Payment recorded successfully');
      setPaymentForm({
        bill_id: '',
        amount_paid: '',
        payment_method: 'online',
        transaction_id: '',
        notes: '',
      });
      await fetchMaintenanceBills();
      await fetchDefaulters();
      await fetchFinancialSummary();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to record payment');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyLateFee = async (billId) => {
    if (!window.confirm('Apply late fee to this bill?')) return;
    try {
      setLoading(true);
      const response = await apiClient.post(`/maintenance/bills/${billId}/apply-late-fee`);
      setSuccess(`Late fee applied: INR ${Number(response.data?.late_fee_amount || 0).toFixed(2)}`);
      await fetchMaintenanceBills();
      await fetchDefaulters();
      await fetchFinancialSummary();
    } catch (err) {
      setError(err.response?.data?.detail || err.response?.data?.message || 'Failed to apply late fee');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container">
      <Sidebar />
      <div className="main-content">
        <Navbar title="Society Manager Dashboard" societyName={societyName} />
        <div className="content-area">
          {error && <div className="alert alert-error" style={{ marginBottom: 'var(--spacing-lg)' }}>{error}</div>}
          {success && <div className="alert alert-success" style={{ marginBottom: 'var(--spacing-lg)' }}>{success}</div>}

          {/* Dashboard Section */}
          <div style={{ marginBottom: 'var(--spacing-xl)' }}>
            <h2 style={{ fontSize: 'var(--font-size-2xl)', color: 'var(--color-primary)', marginBottom: 'var(--spacing-lg)' }}>Dashboard</h2>

            {/* Statistics */}
            <div style={{ marginBottom: 'var(--spacing-xl)' }}>
              <h3 style={{ fontSize: 'var(--font-size-lg)', color: 'var(--color-text)', marginBottom: 'var(--spacing-lg)' }}>Society Statistics</h3>
              <div className="grid grid-4">
                <div className="card" style={{ textAlign: 'center' }}><div>Total Users</div><div style={{ fontSize: 24, fontWeight: 700 }}>{stats.total_users || 0}</div></div>
                <div className="card" style={{ textAlign: 'center' }}><div>Total Visitors</div><div style={{ fontSize: 24, fontWeight: 700 }}>{stats.total_visitors || 0}</div></div>
                <div className="card" style={{ textAlign: 'center' }}><div>Approved</div><div style={{ fontSize: 24, fontWeight: 700 }}>{stats.visitor_statuses?.approved || 0}</div></div>
                <div className="card" style={{ textAlign: 'center' }}><div>Pending</div><div style={{ fontSize: 24, fontWeight: 700 }}>{stats.visitor_statuses?.pending || 0}</div></div>
              </div>
            </div>

            {/* Important Notices */}
            {notices.length > 0 && (
              <div style={{ marginBottom: 'var(--spacing-xl)' }}>
                <h3 style={{ fontSize: 'var(--font-size-lg)', color: 'var(--color-text)', marginBottom: 'var(--spacing-lg)' }}>Important Notices</h3>
                <div style={{ display: 'grid', gap: 'var(--spacing-md)' }}>
                  {notices.slice(0, 3).map((n) => (
                    <div key={n.id} className="card" style={{ borderLeft: n.is_pinned ? '4px solid var(--color-primary)' : 'none', marginBottom: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                        <div style={{ flex: 1 }}>
                          <h4 style={{ margin: '0 0 8px 0' }}>{n.title} {n.is_pinned && <span className="badge badge-primary">Pinned</span>}</h4>
                          <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)' }}>{n.content.substring(0, 100)}...</p>
                          <div style={{ marginTop: '8px', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-light)' }}>Posted: {formatDate(n.created_at)}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Important Alerts */}
            {alerts.length > 0 && (
              <div style={{ marginBottom: 'var(--spacing-xl)' }}>
                <h3 style={{ fontSize: 'var(--font-size-lg)', color: 'var(--color-text)', marginBottom: 'var(--spacing-lg)' }}>Security Alerts</h3>
                <div style={{ display: 'grid', gap: 'var(--spacing-md)' }}>
                  {alerts.slice(0, 3).map((a, i) => (
                    <div key={`${a.type || 'alert'}-${i}`} style={{ borderLeft: a.severity === 'high' ? '4px solid #d64545' : '4px solid #e59b2b', background: '#fff8ea', padding: '12px', borderRadius: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                        <div style={{ flex: 1 }}>
                          <strong>{a.title}</strong>
                          <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)', marginTop: 4 }}>{a.description}</div>
                        </div>
                        <span style={{ textTransform: 'capitalize', padding: '4px 8px', background: a.severity === 'high' ? '#ffebee' : '#fff3e0', borderRadius: 4, fontSize: 'var(--font-size-xs)' }}>{a.severity || 'info'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Navigation Tabs */}
          <div style={{ marginBottom: 'var(--spacing-lg)', display: 'flex', flexDirection: 'column', gap: 8, maxWidth: '220px' }}>
            <h3 style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)', margin: '0 0 8px 0', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Management</h3>
            <button className={`btn ${activeTab === 'users' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('users')} style={{ textAlign: 'left' }}>Users</button>
            <button className={`btn ${activeTab === 'visitors' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('visitors')} style={{ textAlign: 'left' }}>Visitors</button>
            <button className={`btn ${activeTab === 'notices' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('notices')} style={{ textAlign: 'left' }}>Notice Board</button>
            <button className={`btn ${activeTab === 'alerts' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('alerts')} style={{ textAlign: 'left' }}>Security Alerts</button>
            <button className={`btn ${activeTab === 'maintenance' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('maintenance')} style={{ textAlign: 'left' }}>Maintenance & Billing</button>
          </div>

          {activeTab === 'users' && (
            <div style={{ marginBottom: 'var(--spacing-xl)' }}>
              <h2 style={{ fontSize: 'var(--font-size-2xl)', color: 'var(--color-primary)', marginBottom: 'var(--spacing-lg)' }}>Users Management</h2>
              <button className="btn btn-primary" style={{ marginBottom: 'var(--spacing-lg)' }} onClick={() => setShowUserForm(!showUserForm)}>
                {showUserForm ? 'Cancel' : 'Create User'}
              </button>

              {showUserForm && (
                <div className="card" style={{ marginBottom: 'var(--spacing-lg)' }}>
                  <div className="card-header"><h3 className="card-title">Create User</h3></div>
                  <form onSubmit={handleCreateUser}>
                    <div className="form-group"><label className="form-label">Name</label><input className="form-input" value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} required /></div>
                    <div className="form-group">
                      <label className="form-label">Email</label>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <input
                          className="form-input"
                          type="email"
                          value={userForm.email}
                          onChange={(e) => {
                            setUserForm({ ...userForm, email: e.target.value });
                            setOtpSent(false);
                            setEmailVerified(false);
                            setVerificationToken('');
                          }}
                          required
                          style={{ flex: 1, minWidth: 220 }}
                        />
                        <button type="button" className="btn btn-outline btn-sm" onClick={handleSendOtp} disabled={otpSending}>
                          {otpSending ? 'Sending...' : (otpSent ? 'Resend OTP' : 'Send OTP')}
                        </button>
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">OTP</label>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <input
                          className="form-input"
                          type="text"
                          maxLength={6}
                          value={userForm.otp}
                          onChange={(e) => setUserForm({ ...userForm, otp: e.target.value })}
                          placeholder="Enter 6-digit OTP"
                          style={{ flex: 1, minWidth: 220 }}
                        />
                        <button type="button" className="btn btn-outline btn-sm" onClick={handleVerifyOtp} disabled={otpVerifying || !otpSent}>
                          {otpVerifying ? 'Verifying...' : 'Verify OTP'}
                        </button>
                      </div>
                      <small style={{ color: emailVerified ? 'var(--color-success)' : 'var(--color-text-light)' }}>
                        {emailVerified ? 'Email verified' : 'Email must be verified before creating user'}
                      </small>
                    </div>
                    <div className="form-group"><label className="form-label">Password</label><input className="form-input" type="password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} required /></div>
                    <div className="form-group"><label className="form-label">Role</label><select className="form-select" value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>{roleOptions.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</select></div>
                    <button className="btn btn-success" disabled={loading || !emailVerified} style={{ width: '100%' }}>{loading ? 'Saving...' : 'Save User'}</button>
                  </form>
                </div>
              )}

              <div className="card">
                <div className="card-header"><h3 className="card-title">All Users ({users.length})</h3></div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="table">
                    <thead className="table-thead"><tr><th className="table-th">ID</th><th className="table-th">Name</th><th className="table-th">Email</th><th className="table-th">Role</th><th className="table-th">Society</th><th className="table-th">Action</th></tr></thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td className="table-td">{u.id}</td><td className="table-td">{u.name}</td><td className="table-td">{u.email}</td><td className="table-td">{u.role}</td><td className="table-td">{u.society_name || '-'}</td>
                          <td className="table-td">{(u.role !== 'admin' || role === 'admin') && <button className="btn btn-danger btn-sm" onClick={() => handleDeleteUser(u.id)}>Delete</button>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'visitors' && (
            <div style={{ marginBottom: 'var(--spacing-xl)' }}>
              <h2 style={{ fontSize: 'var(--font-size-2xl)', color: 'var(--color-primary)', marginBottom: 'var(--spacing-lg)' }}>Visitors Management</h2>
            <div className="card">
              <div className="card-header"><h3 className="card-title">All Visitors ({visitors.length})</h3></div>
              <div style={{ overflowX: 'auto' }}>
                <table className="table">
                  <thead className="table-thead"><tr><th className="table-th">ID</th><th className="table-th">Name</th><th className="table-th">Purpose</th><th className="table-th">Status</th><th className="table-th">Risk</th><th className="table-th">Blacklisted</th><th className="table-th">Guard Comments</th><th className="table-th">Entry</th><th className="table-th">Exit</th><th className="table-th">Action</th></tr></thead>
                  <tbody>
                    {visitors.map((v) => (
                      <tr key={v.id}>
                        <td className="table-td">{v.id}</td><td className="table-td">{v.name}</td><td className="table-td">{v.purpose}</td><td className="table-td">{v.status}</td><td className="table-td">{v.risk_level || 'N/A'}</td>
                        <td className="table-td">{v.is_blacklisted ? 'Yes' : 'No'}</td><td className="table-td" style={{fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)'}}>{v.guard_comments || '-'}</td><td className="table-td">{formatDate(v.entry_time)}</td><td className="table-td">{formatDate(v.exit_time)}</td>
                        <td className="table-td" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          {v.status === 'pending' && !v.resident_id && !v.is_blacklisted && <button className="btn btn-success btn-sm" onClick={() => handleApproveSocietyVisit(v.id)}>Approve</button>}
                          <button className={`btn btn-sm ${v.is_blacklisted ? 'btn-secondary' : 'btn-danger'}`} onClick={() => handleBlacklist(v)}>{v.is_blacklisted ? 'Unblacklist' : 'Blacklist'}</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            </div>
          )}
          {activeTab === 'notices' && (
            <div style={{ marginBottom: 'var(--spacing-xl)' }}>
              <h2 style={{ fontSize: 'var(--font-size-2xl)', color: 'var(--color-primary)', marginBottom: 'var(--spacing-lg)' }}>Notice Board</h2>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 'var(--spacing-lg)', flexWrap: 'wrap' }}>
                {role === 'admin' && (
                  <select className="form-input" style={{ maxWidth: 280 }} value={noticeSocietyFilter} onChange={(e) => setNoticeSocietyFilter(e.target.value)}>
                    <option value="">All Societies</option>
                    {societies.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                )}
                <button className="btn btn-primary" onClick={() => { if (!showNoticeForm) resetNotice(); setShowNoticeForm(!showNoticeForm); }}>
                  {showNoticeForm ? 'Cancel' : 'Post Notice'}
                </button>
              </div>

              {showNoticeForm && (
                <div className="card" style={{ marginBottom: 'var(--spacing-lg)' }}>
                  <div className="card-header"><h3 className="card-title">{editNotice ? 'Edit Notice' : 'New Notice'}</h3></div>
                  <form onSubmit={handleNoticeSubmit}>
                    {role === 'admin' && (
                      <div className="form-group"><label className="form-label">Society</label><select name="society_id" className="form-select" value={noticeForm.society_id} onChange={(e) => setNoticeForm({ ...noticeForm, society_id: e.target.value })} required><option value="">Select Society</option>{societies.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
                    )}
                    <div className="form-group"><label className="form-label">Title</label><input className="form-input" value={noticeForm.title} onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })} required /></div>
                    <div className="form-group"><label className="form-label">Content</label><textarea className="form-input" rows="4" value={noticeForm.content} onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })} required /></div>
                    <div className="form-group"><label className="form-label">Expiry Date</label><input type="datetime-local" className="form-input" value={noticeForm.expiry_date} onChange={(e) => setNoticeForm({ ...noticeForm, expiry_date: e.target.value })} /></div>
                    <div className="form-group"><label className="form-label">Attachment (PDF)</label><input type="file" className="form-input" accept=".pdf,application/pdf" onChange={(e) => setNoticeForm({ ...noticeForm, attachment: e.target.files?.[0] || null })} /></div>
                    {editNotice?.attachment_path && <div className="form-group"><a href={attachmentUrl(editNotice.attachment_path)} target="_blank" rel="noreferrer">Current attachment</a><label style={{ marginLeft: 10 }}><input type="checkbox" checked={noticeForm.remove_attachment} onChange={(e) => setNoticeForm({ ...noticeForm, remove_attachment: e.target.checked })} /> Remove</label></div>}
                    <div className="form-group"><label><input type="checkbox" checked={noticeForm.is_pinned} onChange={(e) => setNoticeForm({ ...noticeForm, is_pinned: e.target.checked })} /> Pin this notice</label></div>
                    <div className="form-group"><label><input type="checkbox" checked={noticeForm.send_email_notification} onChange={(e) => setNoticeForm({ ...noticeForm, send_email_notification: e.target.checked })} /> Send email notification</label></div>
                    <button className="btn btn-success" style={{ width: '100%' }}>{editNotice ? 'Update Notice' : 'Post Notice'}</button>
                  </form>
                </div>
              )}

              <div className="card">
                <div className="card-header"><h3 className="card-title">Notices ({notices.length})</h3></div>
                <div style={{ display: 'grid', gap: 'var(--spacing-md)', padding: 'var(--spacing-lg)' }}>
                  {notices.map((n) => (
                    <div key={n.id} className="card" style={{ margin: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                        <div>
                          <h4>{n.title} {n.is_pinned && <span className="badge badge-primary">Pinned</span>}</h4>
                          <p style={{ whiteSpace: 'pre-wrap' }}>{n.content}</p>
                          <div style={{ color: 'var(--color-text-light)', fontSize: 'var(--font-size-sm)' }}>Created: {formatDate(n.created_at)}</div>
                          <div style={{ color: 'var(--color-text-light)', fontSize: 'var(--font-size-sm)' }}>Expires: {formatDate(n.expiry_date)}</div>
                          <div style={{ color: 'var(--color-text-light)', fontSize: 'var(--font-size-sm)' }}>Read by: {n.read_count || 0}</div>
                          {n.attachment_path && <a href={attachmentUrl(n.attachment_path)} target="_blank" rel="noreferrer">View attachment</a>}
                        </div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button className="btn btn-outline btn-sm" onClick={() => handlePinNotice(n)}>{n.is_pinned ? 'Unpin' : 'Pin'}</button>
                          <button className="btn btn-outline btn-sm" onClick={() => handleViewReadReceipts(n.id)}>Read Receipts</button>
                          <button className="btn btn-outline btn-sm" onClick={() => handleSendNoticeEmail(n.id)}>Send Email</button>
                          <button className="btn btn-secondary btn-sm" onClick={() => handleEditNotice(n)}>Edit</button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleDeleteNotice(n.id)}>Delete</button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {notices.length === 0 && <div style={{ color: 'var(--color-text-light)' }}>No notices found.</div>}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'alerts' && (
            <div style={{ marginBottom: 'var(--spacing-xl)' }}>
              <h2 style={{ fontSize: 'var(--font-size-2xl)', color: 'var(--color-primary)', marginBottom: 'var(--spacing-lg)' }}>Security Alerts</h2>
              <div className="card">
              <div className="card-header"><h3 className="card-title">Security Alerts ({alerts.length})</h3></div>
              <div style={{ padding: 'var(--spacing-lg)' }}>
                {role === 'admin' && (
                  <div style={{ marginBottom: 'var(--spacing-lg)' }}>
                    <select className="form-input" style={{ maxWidth: 280 }} value={alertSocietyFilter} onChange={(e) => setAlertSocietyFilter(e.target.value)}>
                      <option value="">All Societies</option>
                      {societies.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                )}
                <div style={{ display: 'grid', gap: 'var(--spacing-md)' }}>
                  {alerts.map((a, i) => (
                    <div key={`${a.type || 'alert'}-${i}`} style={{ borderLeft: a.severity === 'high' ? '4px solid #d64545' : '4px solid #e59b2b', background: '#fff8ea', padding: '12px', borderRadius: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                        <strong>{a.title}</strong>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <span style={{ textTransform: 'capitalize' }}>{a.severity || 'info'}</span>
                          <button className="btn btn-outline btn-sm" onClick={() => handleAcknowledgeAlert(a.alert_key)}>Acknowledge</button>
                        </div>
                      </div>
                      <div>{a.description}</div>
                      <div style={{ color: 'var(--color-text-light)', fontSize: 'var(--font-size-sm)' }}>{formatDate(a.timestamp)}</div>
                    </div>
                  ))}
                  {alerts.length === 0 && <div style={{ color: 'var(--color-text-light)' }}>No active alerts.</div>}
                </div>
              </div>
            </div>
            </div>
          )}

          {activeTab === 'maintenance' && (
            <div style={{ marginBottom: 'var(--spacing-xl)' }}>
              <h2 style={{ fontSize: 'var(--font-size-2xl)', color: 'var(--color-primary)', marginBottom: 'var(--spacing-lg)' }}>Maintenance & Billing</h2>
                {financialSummary && (
                  <div className="grid grid-4" style={{ marginBottom: 'var(--spacing-lg)' }}>
                    <div className="card" style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)' }}>Total Bills</div>
                      <div style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>{financialSummary.total_bills || 0}</div>
                    </div>
                    <div className="card" style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)' }}>Amount Due</div>
                      <div style={{ fontSize: 24, fontWeight: 700, marginBottom: 8, color: 'var(--color-danger)' }}>INR {(financialSummary.total_due || 0).toFixed(2)}</div>
                    </div>
                    <div className="card" style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)' }}>Collected</div>
                      <div style={{ fontSize: 24, fontWeight: 700, marginBottom: 8, color: 'var(--color-success)' }}>INR {(financialSummary.total_collected || 0).toFixed(2)}</div>
                    </div>
                    <div className="card" style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)' }}>Collection %</div>
                      <div style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>{financialSummary.collection_percentage || 0}%</div>
                    </div>
                  </div>
                )}

              <div style={{ marginBottom: 'var(--spacing-lg)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className={`btn ${maintenanceSubTab === 'generate-bills' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setMaintenanceSubTab('generate-bills')}>Generate Bills</button>
                <button className={`btn ${maintenanceSubTab === 'payment-status' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setMaintenanceSubTab('payment-status')}>Payment Status</button>
                <button className={`btn ${maintenanceSubTab === 'defaulters' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setMaintenanceSubTab('defaulters')}>Defaulters List</button>
                <button className={`btn ${maintenanceSubTab === 'work-details' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setMaintenanceSubTab('work-details')}>Work Details</button>
              </div>

              {maintenanceSubTab === 'generate-bills' && (
                <div>
                  <button className="btn btn-primary" style={{ marginBottom: 'var(--spacing-lg)' }} onClick={() => setShowBillForm(!showBillForm)}>
                    {showBillForm ? 'Cancel' : 'Generate New Bills'}
                  </button>

                  {showBillForm && (
                    <div className="card" style={{ marginBottom: 'var(--spacing-lg)' }}>
                      <div className="card-header"><h3 className="card-title">Auto-Generate Monthly Maintenance Bills</h3></div>
                      <form onSubmit={handleGenerateBills}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-md)' }}>
                          <div className="form-group">
                            <label className="form-label">Bill Amount (per resident)</label>
                            <input className="form-input" type="number" step="0.01" value={billForm.bill_amount} onChange={(e) => setBillForm({ ...billForm, bill_amount: e.target.value })} required />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Due Date</label>
                            <input className="form-input" type="date" value={billForm.due_date} onChange={(e) => setBillForm({ ...billForm, due_date: e.target.value })} required />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Month</label>
                            <select className="form-select" value={billForm.bill_month} onChange={(e) => setBillForm({ ...billForm, bill_month: parseInt(e.target.value) })}>
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => <option key={m} value={m}>{new Date(2024, m - 1).toLocaleString('en-US', { month: 'long' })}</option>)}
                            </select>
                          </div>
                          <div className="form-group">
                            <label className="form-label">Year</label>
                            <input className="form-input" type="number" value={billForm.bill_year} onChange={(e) => setBillForm({ ...billForm, bill_year: parseInt(e.target.value) })} />
                          </div>
                          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                            <label className="form-label">Linked Maintenance (Optional)</label>
                            <select className="form-select" value={billForm.maintenance_id} onChange={(e) => setBillForm({ ...billForm, maintenance_id: e.target.value })}>
                              <option value="">No specific maintenance</option>
                              {maintenanceList.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
                            </select>
                          </div>
                        </div>
                        <button className="btn btn-success" style={{ width: '100%', marginTop: 'var(--spacing-md)' }} disabled={loading}>
                          {loading ? 'Generating...' : 'Generate Bills for All Residents'}
                        </button>
                      </form>
                    </div>
                  )}

                  <div className="card">
                    <div className="card-header"><h3 className="card-title">Recent Bills ({bills.length})</h3></div>
                    <div style={{ overflowX: 'auto' }}>
                      <table className="table">
                        <thead className="table-thead">
                          <tr>
                            <th className="table-th">Bill ID</th>
                            <th className="table-th">Resident</th>
                            <th className="table-th">Amount</th>
                            <th className="table-th">Due Date</th>
                            <th className="table-th">Status</th>
                            <th className="table-th">Month/Year</th>
                            <th className="table-th">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bills.slice(0, 20).map((b) => (
                            <tr key={b.id}>
                              <td className="table-td">{b.id}</td>
                              <td className="table-td">{b.resident_name}</td>
                              <td className="table-td">INR {(b.bill_amount + b.late_fee_amount).toFixed(2)}</td>
                              <td className="table-td">{formatDateOnly(b.due_date)}</td>
                              <td className="table-td"><span className={`badge ${b.status === 'paid' ? 'badge-success' : b.status === 'partial_paid' ? 'badge-warning' : 'badge-danger'}`}>{b.status}</span></td>
                              <td className="table-td">{b.bill_month}/{b.bill_year}</td>
                              <td className="table-td"><button className="btn btn-primary btn-sm" onClick={() => setPaymentForm({ ...paymentForm, bill_id: b.id })}>Record Payment</button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {maintenanceSubTab === 'payment-status' && (
                <div>
                  <div style={{ marginBottom: 'var(--spacing-lg)', padding: 'var(--spacing-lg)', background: '#f5f5f5', borderRadius: 8 }}>
                    <h4>Record Payment</h4>
                    <form onSubmit={handleRecordPayment} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 'var(--spacing-md)', marginTop: 'var(--spacing-md)' }}>
                      <div>
                        <label className="form-label">Select Bill</label>
                        <select className="form-select" value={paymentForm.bill_id} onChange={(e) => setPaymentForm({ ...paymentForm, bill_id: e.target.value })} required>
                          <option value="">Choose a bill...</option>
                          {bills.filter(b => b.status !== 'paid').map(b => (
                            <option key={b.id} value={b.id}>{b.resident_name} - INR {Number(b.outstanding || 0).toFixed(2)} outstanding</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="form-label">Amount Paid</label>
                        <input className="form-input" type="number" step="0.01" value={paymentForm.amount_paid} onChange={(e) => setPaymentForm({ ...paymentForm, amount_paid: e.target.value })} required />
                      </div>
                      <div>
                        <label className="form-label">Payment Method</label>
                        <select className="form-select" value={paymentForm.payment_method} onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value })}>
                          <option value="online">Online</option>
                          <option value="cash">Cash</option>
                          <option value="cheque">Cheque</option>
                          <option value="bank_transfer">Bank Transfer</option>
                        </select>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                        <button className="btn btn-success" style={{ width: '100%' }} disabled={loading}>{loading ? 'Recording...' : 'Record Payment'}</button>
                      </div>
                    </form>
                  </div>

                  <div className="card">
                    <div className="card-header"><h3 className="card-title">Payment Status - All Bills</h3></div>
                    <div style={{ overflowX: 'auto' }}>
                      <table className="table">
                        <thead className="table-thead">
                          <tr>
                            <th className="table-th">Bill ID</th>
                            <th className="table-th">Resident</th>
                            <th className="table-th">Bill Amount</th>
                            <th className="table-th">Payments</th>
                            <th className="table-th">Remaining Due</th>
                            <th className="table-th">Status</th>
                            <th className="table-th">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bills.map((b) => (
                            <tr key={b.id}>
                              <td className="table-td">{b.id}</td>
                              <td className="table-td">{b.resident_name}</td>
                              <td className="table-td">INR {Number(b.bill_amount || 0).toFixed(2)}</td>
                              <td className="table-td">INR {Number(b.total_paid || 0).toFixed(2)}</td>
                              <td className="table-td" style={{ color: b.outstanding > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>INR {Number(b.outstanding || 0).toFixed(2)}</td>
                              <td className="table-td"><span className={`badge ${b.status === 'paid' ? 'badge-success' : b.status === 'partial_paid' ? 'badge-warning' : 'badge-danger'}`}>{b.status}</span></td>
                              <td className="table-td">
                                <button className="btn btn-primary btn-sm" style={{ marginRight: 8 }} onClick={() => setPaymentForm({ ...paymentForm, bill_id: b.id })}>Pay Now</button>
                                {b.status !== 'paid' && new Date(b.due_date) < new Date() && !b.late_fee_applied && <button className="btn btn-warning btn-sm" onClick={() => handleApplyLateFee(b.id)}>Apply Late Fee</button>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {maintenanceSubTab === 'defaulters' && (
                <div className="card">
                  <div className="card-header">
                    <h3 className="card-title">Defaulters List ({defaulters.length})</h3>
                    <p style={{ color: 'var(--color-text-light)', marginTop: 8 }}>Residents with unpaid or partially paid bills</p>
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table className="table">
                      <thead className="table-thead">
                        <tr>
                          <th className="table-th">Resident Name</th>
                          <th className="table-th">Email</th>
                          <th className="table-th">Total Outstanding</th>
                          <th className="table-th">Bills Count</th>
                          <th className="table-th">Days Overdue</th>
                          <th className="table-th">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {defaulters.length > 0 ? defaulters.map((d) => (
                          <tr key={d.resident_id}>
                            <td className="table-td">{d.resident_name}</td>
                            <td className="table-td">{d.resident_email}</td>
                            <td className="table-td" style={{ color: 'var(--color-danger)', fontWeight: 700 }}>INR {Number(d.total_outstanding || 0).toFixed(2)}</td>
                            <td className="table-td">{d.bill_count}</td>
                            <td className="table-td"><span style={{ background: d.days_overdue > 30 ? '#ffcccc' : '#fff9e6', padding: '4px 8px', borderRadius: 4 }}>{d.days_overdue} days</span></td>
                            <td className="table-td"><button className="btn btn-primary btn-sm" onClick={() => { setMaintenanceSubTab('payment-status'); setPaymentForm({ ...paymentForm, bill_id: d.bill_ids[0] }); }}>Record Payment</button></td>
                          </tr>
                        )) : <tr><td colSpan="6" style={{ textAlign: 'center', padding: 'var(--spacing-lg)', color: 'var(--color-text-light)' }}>No defaulters - All bills paid!</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {maintenanceSubTab === 'work-details' && (
                <div>
                  <button className="btn btn-primary" style={{ marginBottom: 'var(--spacing-lg)' }} onClick={() => setShowMaintenanceForm(!showMaintenanceForm)}>
                    {showMaintenanceForm ? 'Cancel' : 'Add Maintenance Work'}
                  </button>

                  {showMaintenanceForm && (
                    <div className="card" style={{ marginBottom: 'var(--spacing-lg)' }}>
                      <div className="card-header"><h3 className="card-title">New Maintenance Work</h3></div>
                      <form onSubmit={handleCreateMaintenance}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-md)' }}>
                          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                            <label className="form-label">Work Title *</label>
                            <input className="form-input" value={maintenanceForm.title} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, title: e.target.value })} placeholder="e.g., Roof Repair, Plumbing Fix" required />
                          </div>
                          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                            <label className="form-label">Description</label>
                            <textarea className="form-input" rows="3" value={maintenanceForm.description} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, description: e.target.value })} placeholder="Detailed description of the work" />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Contractor/Worker Name *</label>
                            <input className="form-input" value={maintenanceForm.assigned_to_name} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, assigned_to_name: e.target.value })} required />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Contact Number</label>
                            <input className="form-input" type="tel" value={maintenanceForm.assigned_to_contact} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, assigned_to_contact: e.target.value })} />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Email</label>
                            <input className="form-input" type="email" value={maintenanceForm.assigned_to_email} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, assigned_to_email: e.target.value })} />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Budget Amount (INR) *</label>
                            <input className="form-input" type="number" step="0.01" value={maintenanceForm.amount} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, amount: e.target.value })} required />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Start Date *</label>
                            <input className="form-input" type="date" value={maintenanceForm.start_date} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, start_date: e.target.value })} required />
                          </div>
                          <div className="form-group">
                            <label className="form-label">End Date *</label>
                            <input className="form-input" type="date" value={maintenanceForm.end_date} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, end_date: e.target.value })} required />
                          </div>
                        </div>
                        <button className="btn btn-success" style={{ width: '100%', marginTop: 'var(--spacing-md)' }} disabled={loading}>
                          {loading ? 'Creating...' : 'Create Maintenance Work'}
                        </button>
                      </form>
                    </div>
                  )}

                  <div className="card">
                    <div className="card-header"><h3 className="card-title">Maintenance Schedule ({maintenanceList.length})</h3></div>
                    <div style={{ display: 'grid', gap: 'var(--spacing-md)', padding: 'var(--spacing-lg)' }}>
                      {maintenanceList.length > 0 ? maintenanceList.map((m) => (
                        <div key={m.id} className="card" style={{ margin: 0, borderLeft: '4px solid var(--color-primary)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--spacing-md)', flexWrap: 'wrap' }}>
                            <div style={{ flex: 1 }}>
                              <h4 style={{ marginBottom: 8 }}>{m.title} <span className={`badge ${m.status === 'completed' ? 'badge-success' : m.status === 'in_progress' ? 'badge-warning' : 'badge-info'}`}>{m.status}</span></h4>
                              {m.description && <p style={{ color: 'var(--color-text-light)', marginBottom: 8, whiteSpace: 'pre-wrap' }}>{m.description}</p>}
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-md)', marginBottom: 8 }}>
                                <div>
                                  <strong style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)' }}>Assigned To:</strong>
                                  <div>{m.assigned_to_name}</div>
                                  {m.assigned_to_contact && <div style={{ fontSize: 'var(--font-size-sm)' }}>Phone: {m.assigned_to_contact}</div>}
                                  {m.assigned_to_email && <div style={{ fontSize: 'var(--font-size-sm)' }}>Email: {m.assigned_to_email}</div>}
                                </div>
                                <div>
                                  <strong style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)' }}>Duration:</strong>
                                  <div>{formatDateOnly(m.start_date)} to {formatDateOnly(m.end_date)}</div>
                                  <div style={{ fontSize: 'var(--font-size-sm)' }}>Budget: INR {Number(m.amount || 0).toFixed(2)}</div>
                                </div>
                              </div>
                              {m.documents_count > 0 && <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-primary)' }}>Documents: {m.documents_count} attached</div>}
                            </div>
                          </div>
                        </div>
                      )) : <div style={{ textAlign: 'center', padding: 'var(--spacing-lg)', color: 'var(--color-text-light)' }}>No maintenance work scheduled</div>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
