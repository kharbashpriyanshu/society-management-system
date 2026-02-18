import { useState, useEffect } from 'react';
import apiClient from '../api/api';
import { Sidebar } from '../components/Sidebar';
import { Navbar } from '../components/Navbar';
import '../styles/theme.css';
import '../styles/layout.css';
import '../styles/components.css';

export const AdminDashboard = () => {
  const [alerts, setAlerts] = useState([]);
  const [analytics, setAnalytics] = useState({
    total_visitors: 0,
    approved_visitors: 0,
    rejected_visitors: 0,
    pending_visitors: 0,
    high_risk_visitors: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Registration State
  const [activeTab, setActiveTab] = useState('overview');
  const [societyForm, setSocietyForm] = useState({
    name: '',
    address: '',
    manager_name: '',
    manager_email: '',
    manager_password: ''
  });
  const [regStatus, setRegStatus] = useState({ loading: false, error: '', success: '' });

  // User Management State
  const [societies, setSocieties] = useState([]);
  const [selectedSociety, setSelectedSociety] = useState('');
  const [societyUsers, setSocietyUsers] = useState([]);

  // Debug info
  useEffect(() => {
    console.log('Current user role:', localStorage.getItem('user_role'));
    console.log('Current user id:', localStorage.getItem('user_id'));
    console.log('Token exists:', !!localStorage.getItem('access_token'));
  }, []);

  const fetchSocieties = async () => {
    try {
      const societiesRes = await apiClient.get('/admin/societies');
      setSocieties(Array.isArray(societiesRes.data) ? societiesRes.data : []);
    } catch (socErr) {
      console.error('Failed to fetch societies', socErr);
      setSocieties([]);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      // Fetch alerts
      try {
        const alertsResponse = await apiClient.get('/admin/security-alerts');
        console.log('✅ Alerts response:', alertsResponse.data);
        
        if (alertsResponse.data && Array.isArray(alertsResponse.data.alerts)) {
          setAlerts(alertsResponse.data.alerts);
        } else if (Array.isArray(alertsResponse.data)) {
          setAlerts(alertsResponse.data);
        } else {
          console.warn('⚠️ Unexpected alerts response format:', alertsResponse.data);
          setAlerts([]);
        }
      } catch (alertsErr) {
        console.error('❌ Alerts error status:', alertsErr.response?.status);
        console.error('❌ Alerts error data:', alertsErr.response?.data);
        setAlerts([]);
        if (alertsErr.response?.status === 401 || alertsErr.response?.status === 403) {
          throw alertsErr;
        }
      }

      // Fetch analytics
      try {
        const analyticsResponse = await apiClient.get('/admin/analytics');
        console.log('✅ Analytics response:', analyticsResponse.data);
        
        if (analyticsResponse.data && typeof analyticsResponse.data === 'object' && !Array.isArray(analyticsResponse.data)) {
          const data = analyticsResponse.data;
          setAnalytics({
            total_visitors: Number(data.total_visitors) || 0,
            approved_visitors: Number(data.approved_visitors) || 0,
            rejected_visitors: Number(data.rejected_visitors) || 0,
            pending_visitors: Number(data.pending_visitors) || 0,
            high_risk_visitors: Number(data.high_risk_visitors) || 0,
          });
        }
      } catch (analyticsErr) {
        console.error('❌ Analytics error status:', analyticsErr.response?.status);
        console.error('❌ Analytics error data:', analyticsErr.response?.data);
        if (analyticsErr.response?.status === 401 || analyticsErr.response?.status === 403) {
          throw analyticsErr;
        }
      }

      // Fetch Societies for dropdown
      await fetchSocieties();
    } catch (err) {
      console.error('❌ Critical error fetching admin data:', err);
      if (err.response?.status === 401) {
        setError('Authentication failed. Please login again.');
      } else if (err.response?.status === 403) {
        setError('You do not have admin access.');
      } else {
        setError(`Failed to fetch admin data: ${err.message}`);
      }
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRegisterSociety = async (e) => {
    e.preventDefault();
    setRegStatus({ loading: true, error: '', success: '' });

    try {
      await apiClient.post('/admin/register-society', societyForm);
      await fetchSocieties();
      setRegStatus({ 
        loading: false, 
        error: '', 
        success: `Society "${societyForm.name}" registered successfully!` 
      });
      setSocietyForm({
        name: '',
        address: '',
        manager_name: '',
        manager_email: '',
        manager_password: ''
      });
    } catch (err) {
      setRegStatus({ loading: false, error: err.response?.data?.detail || 'Failed to register society', success: '' });
    }
  };

  const handleSocietyChange = async (e) => {
    const societyId = e.target.value;
    setSelectedSociety(societyId);
    setSocietyUsers([]);

    if (societyId) {
      try {
        const res = await apiClient.get(`/manager/users?society_id=${societyId}`);
        setSocietyUsers(res.data.users || []);
      } catch (err) {
        console.error("Failed to fetch users for society", err);
      }
    }
  };

  const StatCard = ({ icon, label, value, trend }) => {
    // Safeguard: ensure value is a number
    const safeValue = typeof value === 'number' ? value : 0;
    
    return (
      <div className="card" style={{ position: 'relative', overflow: 'hidden' }}>
        <div style={{
          position: 'absolute',
          top: 0,
          right: 0,
          width: '80px',
          height: '80px',
          background: 'rgba(58, 111, 111, 0.05)',
          borderRadius: '50%',
          transform: 'translate(30%, -30%)',
        }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{
            fontSize: '28px',
            marginBottom: '8px',
          }}>
            {icon}
          </div>
          <div style={{
            fontSize: 'var(--font-size-sm)',
            color: 'var(--color-text-light)',
            marginBottom: '8px',
          }}>
            {label}
          </div>
          <div style={{
            fontSize: 'var(--font-size-3xl)',
            fontWeight: '700',
            color: 'var(--color-primary)',
          }}>
            {safeValue}
          </div>
          {trend && (
            <div style={{
              fontSize: 'var(--font-size-sm)',
              color: 'var(--color-success)',
              marginTop: '8px',
            }}>
              {trend}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="app-container">
      <Sidebar />
      <div className="main-content">
        <Navbar title="Admin Dashboard" />
        <div className="content-area">
          {/* Tabs */}
          <div style={{ marginBottom: 'var(--spacing-lg)', display: 'flex', gap: '10px' }}>
            <button 
              className={`btn ${activeTab === 'overview' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setActiveTab('overview')}
            >
              📊 Overview
            </button>
            <button 
              className={`btn ${activeTab === 'register' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setActiveTab('register')}
            >
              🏢 Register Society
            </button>
            <button 
              className={`btn ${activeTab === 'users' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setActiveTab('users')}
            >
              👥 Manage Users
            </button>
          </div>

          {activeTab === 'overview' ? (
            <>
              {error && (
                <div className="alert alert-error" style={{ marginBottom: 'var(--spacing-lg)' }}>
                  ⚠️ {error}
                </div>
              )}
              {loading ? (
            <div style={{ textAlign: 'center', padding: 'var(--spacing-xl)' }}>
              <div className="loader"></div>
              <p style={{ marginTop: 'var(--spacing-lg)' }}>Loading admin data...</p>
            </div>
          ) : (
            <>
              {/* Analytics Section */}
              <div style={{ marginBottom: 'var(--spacing-xl)' }}>
                <h2 style={{
                  fontSize: 'var(--font-size-2xl)',
                  fontWeight: '600',
                  marginBottom: 'var(--spacing-lg)',
                  color: 'var(--color-primary)',
                }}>
                  📊 Analytics Overview
                </h2>
                <div className="grid grid-4">
                  <StatCard icon="🌍" label="Total Visitors" value={analytics.total_visitors} />
                  <StatCard icon="✅" label="Approved" value={analytics.approved_visitors} />
                  <StatCard icon="⏳" label="Pending" value={analytics.pending_visitors} />
                  <StatCard icon="⚠️" label="High Risk" value={analytics.high_risk_visitors} />
                </div>
              </div>

              {/* Security Alerts Section */}
              <div>
                <h2 style={{
                  fontSize: 'var(--font-size-2xl)',
                  fontWeight: '600',
                  marginBottom: 'var(--spacing-lg)',
                  color: 'var(--color-primary)',
                }}>
                  🚨 Security Alerts
                </h2>

                {alerts && alerts.length > 0 ? (
                  <div style={{ display: 'grid', gap: 'var(--spacing-lg)' }}>
                    {alerts.filter(alert => alert && typeof alert === 'object' && alert.title && alert.description).map((alert, index) => (
                      <div key={index} className="card">
                        <div style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 'var(--spacing-lg)',
                        }}>
                          <div style={{
                            fontSize: '24px',
                            minWidth: '30px',
                          }}>
                            {alert.severity === 'high' ? '🔴' : alert.severity === 'medium' ? '🟠' : '🟡'}
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{
                              fontSize: 'var(--font-size-lg)',
                              fontWeight: '600',
                              marginBottom: '4px',
                            }}>
                              {alert.title}
                            </div>
                            <div style={{
                              fontSize: 'var(--font-size-base)',
                              color: 'var(--color-text-light)',
                              marginBottom: '8px',
                            }}>
                              {alert.description}
                            </div>
                            <div style={{
                              fontSize: 'var(--font-size-sm)',
                              color: 'var(--color-text-lighter)',
                            }}>
                              {new Date(alert.timestamp).toLocaleString()}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="card" style={{ textAlign: 'center', padding: 'var(--spacing-xl)' }}>
                    <p style={{ fontSize: 'var(--font-size-lg)', color: 'var(--color-text-light)' }}>
                      ✅ No security alerts at this time
                    </p>
                  </div>
                )}
              </div>
            </>
              )}
            </>
          ) : activeTab === 'register' ? (
            <div className="card" style={{ maxWidth: '600px', margin: '0 auto' }}>
              <div className="card-header">
                <h3 className="card-title">Register New Society</h3>
              </div>
              
              {regStatus.error && <div className="alert alert-error">⚠️ {regStatus.error}</div>}
              {regStatus.success && <div className="alert alert-success">✅ {regStatus.success}</div>}

              <form onSubmit={handleRegisterSociety}>
                <div className="form-group">
                  <label className="form-label">Society Name <span className="form-required">*</span></label>
                  <input type="text" className="form-input" required 
                    value={societyForm.name} 
                    onChange={e => setSocietyForm({...societyForm, name: e.target.value})} 
                    placeholder="e.g. Green Valley Residency" />
                </div>
                <div className="form-group">
                  <label className="form-label">Address <span className="form-required">*</span></label>
                  <input type="text" className="form-input" required 
                    value={societyForm.address} 
                    onChange={e => setSocietyForm({...societyForm, address: e.target.value})} 
                    placeholder="e.g. 123 Main St, City" />
                </div>
                
                <hr style={{ margin: '20px 0', border: '0', borderTop: '1px solid var(--color-border)' }} />
                <h4 style={{ marginBottom: '15px', color: 'var(--color-primary)' }}>Manager Credentials</h4>

                <div className="form-group">
                  <label className="form-label">Manager Name <span className="form-required">*</span></label>
                  <input type="text" className="form-input" required 
                    value={societyForm.manager_name} 
                    onChange={e => setSocietyForm({...societyForm, manager_name: e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">Manager Email <span className="form-required">*</span></label>
                  <input type="email" className="form-input" required 
                    value={societyForm.manager_email} 
                    onChange={e => setSocietyForm({...societyForm, manager_email: e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">Password <span className="form-required">*</span></label>
                  <input type="password" className="form-input" required 
                    value={societyForm.manager_password} 
                    onChange={e => setSocietyForm({...societyForm, manager_password: e.target.value})} />
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={regStatus.loading}>
                  {regStatus.loading ? '⏳ Registering...' : 'Register Society'}
                </button>
              </form>
            </div>
          ) : (
            // USERS TAB
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Society Users</h3>
              </div>
              <div style={{ padding: 'var(--spacing-lg)' }}>
                <div className="form-group">
                  <label className="form-label">Select Society to View Users</label>
                  <select 
                    className="form-input" 
                    value={selectedSociety} 
                    onChange={handleSocietyChange}
                  >
                    <option value="">-- Select a Society --</option>
                    {societies.map(soc => (
                      <option key={soc.id} value={soc.id}>{soc.name}</option>
                    ))}
                  </select>
                </div>

                {selectedSociety && (
                  <div style={{ marginTop: '20px' }}>
                    {societyUsers.length === 0 ? (
                      <p>No users found in this society.</p>
                    ) : (
                      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                          <tr style={{ textAlign: 'left', borderBottom: '1px solid #eee' }}>
                            <th style={{ padding: '10px' }}>Name</th>
                            <th style={{ padding: '10px' }}>Email</th>
                            <th style={{ padding: '10px' }}>Role</th>
                          </tr>
                        </thead>
                        <tbody>
                          {societyUsers.map(user => (
                            <tr key={user.id} style={{ borderBottom: '1px solid #f5f5f5' }}>
                              <td style={{ padding: '10px' }}>{user.name}</td>
                              <td style={{ padding: '10px' }}>{user.email}</td>
                              <td style={{ padding: '10px' }}>
                                <span className={`badge badge-${user.role === 'society_manager' ? 'primary' : 'secondary'}`}>
                                  {user.role}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
