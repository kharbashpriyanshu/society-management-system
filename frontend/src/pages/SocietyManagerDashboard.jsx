import { useState, useEffect } from 'react';
import apiClient from '../api/api';
import { Sidebar } from '../components/Sidebar';
import { Navbar } from '../components/Navbar';
import '../styles/theme.css';
import '../styles/layout.css';
import '../styles/components.css';

export const SocietyManagerDashboard = () => {
  const [users, setUsers] = useState([]);
  const [visitors, setVisitors] = useState([]);
  const [stats, setStats] = useState({});
  const [activeTab, setActiveTab] = useState('users');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [societyName, setSocietyName] = useState('');
  const currentUserRole = localStorage.getItem('user_role');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'resident',
  });

  // Available roles based on current user's role
  const getAvailableRoles = () => {
    if (currentUserRole === 'admin') {
      return [
        { value: 'admin', label: 'Admin' },
        { value: 'guard', label: 'Guard' },
        { value: 'resident', label: 'Resident' },
        { value: 'society_manager', label: 'Society Manager' },
      ];
    } else if (currentUserRole === 'society_manager') {
      return [
        { value: 'guard', label: 'Guard' },
        { value: 'resident', label: 'Resident' },
      ];
    }
    return [];
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersRes, visitorsRes, statsRes] = await Promise.all([
        apiClient.get('/manager/users'),
        apiClient.get('/manager/visitors'),
        apiClient.get('/manager/statistics'),
      ]);

      setUsers(usersRes.data.users || []);
      setVisitors(visitorsRes.data.visitors || []);
      setStats(statsRes.data || {});
      setSocietyName(statsRes.data?.society_name || '');
      setError('');
    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await apiClient.post('/manager/users/create', formData);
      setSuccess(`User ${formData.name} created successfully!`);
      setFormData({ name: '', email: '', password: '', role: 'resident' });
      setShowCreateForm(false);
      await fetchData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create user');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;

    try {
      await apiClient.delete(`/manager/users/${userId}`);
      setSuccess('User deleted successfully');
      await fetchData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete user');
    }
  };

  const handleApproveSocietyVisit = async (visitorId) => {
    try {
      await apiClient.put(`/visitors/${visitorId}/approve`);
      setSuccess('Society visit approved successfully');
      await fetchData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to approve society visit');
    }
  };

  const StatCard = ({ icon, label, value }) => (
    <div className="card" style={{ textAlign: 'center' }}>
      <div style={{ fontSize: '32px', marginBottom: '8px' }}>{icon}</div>
      <div style={{ color: 'var(--color-text-light)', marginBottom: '8px' }}>{label}</div>
      <div style={{ fontSize: '24px', fontWeight: '700', color: 'var(--color-primary)' }}>
        {value}
      </div>
    </div>
  );

  return (
    <div className="app-container">
      <Sidebar />
      <div className="main-content">
        <Navbar title="Society Manager Dashboard" societyName={societyName} />
        <div className="content-area">
          {error && (
            <div className="alert alert-error" style={{ marginBottom: 'var(--spacing-lg)' }}>
              Error: {error}
            </div>
          )}
          {success && (
            <div className="alert alert-success" style={{ marginBottom: 'var(--spacing-lg)' }}>
              Success: {success}
            </div>
          )}

          {/* Dashboard Section */}
          <div style={{ marginBottom: 'var(--spacing-xl)' }}>
            <h2 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: '600', marginBottom: 'var(--spacing-lg)', color: 'var(--color-primary)' }}>
              Dashboard
            </h2>
            
            {/* Statistics */}
            <div style={{ marginBottom: 'var(--spacing-xl)' }}>
              <h3 style={{ fontSize: 'var(--font-size-lg)', color: 'var(--color-text)', marginBottom: 'var(--spacing-lg)' }}>Society Statistics</h3>
              <div className="grid grid-4">
                <StatCard icon="Users" label="Total Users" value={stats.total_users || 0} />
                <StatCard icon="Visitors" label="Total Visitors" value={stats.total_visitors || 0} />
                <StatCard icon="Approved" label="Approved" value={stats.visitor_statuses?.approved || 0} />
                <StatCard icon="Pending" label="Pending" value={stats.visitor_statuses?.pending || 0} />
              </div>
            </div>

            {/* Navigation Tabs - Vertical Layout */}
            <div style={{ marginBottom: 'var(--spacing-lg)', display: 'flex', flexDirection: 'column', gap: 'var(--spacing-sm)', maxWidth: '220px' }}>
              <h3 style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)', margin: '0 0 8px 0', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Management</h3>
              <button
                onClick={() => setActiveTab('users')}
                style={{
                  padding: 'var(--spacing-md) var(--spacing-lg)',
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                  fontSize: 'var(--font-size-lg)',
                  fontWeight: activeTab === 'users' ? '600' : '400',
                  color: activeTab === 'users' ? 'var(--color-primary)' : 'var(--color-text-light)',
                  borderRight: activeTab === 'users' ? '3px solid var(--color-primary)' : 'none',
                  textAlign: 'left',
                }}
              >
                Users Management
              </button>
              <button
                onClick={() => setActiveTab('visitors')}
                style={{
                  padding: 'var(--spacing-md) var(--spacing-lg)',
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                  fontSize: 'var(--font-size-lg)',
                  fontWeight: activeTab === 'visitors' ? '600' : '400',
                  color: activeTab === 'visitors' ? 'var(--color-primary)' : 'var(--color-text-light)',
                  borderRight: activeTab === 'visitors' ? '3px solid var(--color-primary)' : 'none',
                  textAlign: 'left',
                }}
              >
                Visitors
              </button>
            </div>

            {/* Users Tab */}
            {activeTab === 'users' && (
              <div style={{ marginBottom: 'var(--spacing-xl)' }}>
                <h2 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: '600', marginBottom: 'var(--spacing-lg)', color: 'var(--color-primary)' }}>
                Users Management
                </h2>
              <div style={{ marginBottom: 'var(--spacing-lg)' }}>
                <button
                  className="btn btn-primary"
                  onClick={() => setShowCreateForm(!showCreateForm)}
                >
                  {showCreateForm ? 'Cancel' : 'Create New User'}
                </button>
              </div>

              {showCreateForm && (
                <div className="card" style={{ marginBottom: 'var(--spacing-lg)' }}>
                  <div className="card-header">
                    <h3 className="card-title">Create New User</h3>
                  </div>
                  <form onSubmit={handleCreateUser}>
                    <div className="form-group">
                      <label className="form-label">Name <span className="form-required">*</span></label>
                      <input
                        type="text"
                        className="form-input"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Email <span className="form-required">*</span></label>
                      <input
                        type="email"
                        className="form-input"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Password <span className="form-required">*</span></label>
                      <input
                        type="password"
                        className="form-input"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Role <span className="form-required">*</span></label>
                      <select
                        className="form-select"
                        value={formData.role}
                        onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                      >
                        {getAvailableRoles().map((role) => (
                          <option key={role.value} value={role.value}>
                            {role.label}
                          </option>
                        ))}
                      </select>
                      {currentUserRole === 'society_manager' && (
                        <small style={{ color: 'var(--color-text-light)', marginTop: '4px', display: 'block' }}>
                          Note: You can only create Guards and Residents. Only admins can create Managers.
                        </small>
                      )}
                    </div>

                    <button type="submit" className="btn btn-success" disabled={loading} style={{ width: '100%' }}>
                      {loading ? 'Creating...' : 'Create User'}
                    </button>
                  </form>
                </div>
              )}

              {/* Users Table */}
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title">All Users ({users.length})</h3>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="table">
                    <thead className="table-thead">
                      <tr>
                        <th className="table-th">ID</th>
                        <th className="table-th">Name</th>
                        <th className="table-th">Email</th>
                        <th className="table-th">Role</th>
                        <th className="table-th">Society</th>
                        <th className="table-th">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((user) => (
                        <tr key={user.id}>
                          <td className="table-td">{user.id}</td>
                          <td className="table-td">{user.name}</td>
                          <td className="table-td">{user.email}</td>
                          <td className="table-td">
                            <span className="badge badge-primary" style={{ textTransform: 'capitalize' }}>
                              {user.role}
                            </span>
                          </td>
                          <td className="table-td">{user.society_name || '-'}</td>
                          <td className="table-td">
                            {user.role !== 'admin' && (
                              <button
                                className="btn btn-danger btn-sm"
                                onClick={() => handleDeleteUser(user.id)}
                              >
                                Delete
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Visitors Tab */}
          {activeTab === 'visitors' && (
            <div style={{ marginBottom: 'var(--spacing-xl)' }}>
              <h2 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: '600', marginBottom: 'var(--spacing-lg)', color: 'var(--color-primary)' }}>
                Visitors Management
              </h2>
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">All Visitors ({visitors.length})</h3>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="table">
                  <thead className="table-thead">
                    <tr>
                      <th className="table-th">ID</th>
                      <th className="table-th">Name</th>
                      <th className="table-th">Destination</th>
                      <th className="table-th">Purpose</th>
                      <th className="table-th">Status</th>
                      <th className="table-th">Risk Level</th>
                      <th className="table-th">Guard Comments</th>
                      <th className="table-th">Entry Time</th>
                      <th className="table-th">Exit Time</th>
                      <th className="table-th">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visitors.map((visitor) => (
                      <tr key={visitor.id}>
                        <td className="table-td">{visitor.id}</td>
                        <td className="table-td">{visitor.name}</td>
                        <td className="table-td">
                          {visitor.resident_id ? `Resident #${visitor.resident_id}` : 'Society'}
                        </td>
                        <td className="table-td">{visitor.purpose}</td>
                        <td className="table-td">
                          <span className={`badge badge-${visitor.status === 'approved' ? 'success' : visitor.status === 'rejected' ? 'danger' : 'warning'}`}>
                            {visitor.status}
                          </span>
                        </td>
                        <td className="table-td">
                          <span className={`badge badge-risk-${visitor.risk_level || 'low'}`}>
                            {visitor.risk_level || 'N/A'}
                          </span>
                        </td>
                        <td className="table-td">
                          <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)' }}>
                            {visitor.guard_comments || '-'}
                          </span>
                        </td>
                        <td className="table-td">
                          {visitor.entry_time ? new Date(visitor.entry_time).toLocaleString() : '-'}
                        </td>
                        <td className="table-td">
                          {visitor.exit_time ? new Date(visitor.exit_time).toLocaleString() : '-'}
                        </td>
                        <td className="table-td">
                          {visitor.status === 'pending' && !visitor.resident_id ? (
                            <button
                              className="btn btn-success btn-sm"
                              onClick={() => handleApproveSocietyVisit(visitor.id)}
                            >
                              Approve
                            </button>
                          ) : (
                            <span style={{ color: 'var(--color-text-light)' }}>-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            </div>
          )}
        </div>
      </div>
    </div>
    </div>
  );
};
