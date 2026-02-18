import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/api';
import '../styles/theme.css';
import '../styles/components.css';

export const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('username', email);
      formData.append('password', password);

      const response = await apiClient.post('/login', formData);

      localStorage.setItem('access_token', response.data.access_token);
      localStorage.setItem('user_role', response.data.role);
      localStorage.setItem('user_id', response.data.user_id);

      // Redirect based on role
      if (response.data.role === 'admin') {
        navigate('/admin');
      } else if (response.data.role === 'society_manager') {
        navigate('/society-manager');
      } else if (response.data.role === 'guard') {
        // Redirect guard to regular portal
        window.location.href = `${import.meta.env.VITE_MAIN_PORTAL_URL || 'http://localhost:7266'}/guard`;
      } else if (response.data.role === 'resident') {
        // Redirect resident to regular portal
        window.location.href = `${import.meta.env.VITE_MAIN_PORTAL_URL || 'http://localhost:7266'}/resident`;
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      backgroundColor: 'var(--color-bg)',
      padding: 'var(--spacing-lg)',
    }}>
      <div className="card" style={{ width: '100%', maxWidth: '400px' }}>
        <div className="card-header" style={{ marginBottom: '24px' }}>
          <h1 style={{
            fontSize: 'var(--font-size-3xl)',
            color: 'var(--color-primary)',
            textAlign: 'center',
            marginBottom: '8px',
          }}>
            🔐
          </h1>
          <h2 style={{
            fontSize: 'var(--font-size-2xl)',
            color: 'var(--color-primary)',
            textAlign: 'center',
          }}>
            Society Manager Login
          </h2>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 'var(--spacing-lg)' }}>
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">
              Email <span className="form-required">*</span>
            </label>
            <input
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="your@email.com"
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              Password <span className="form-required">*</span>
            </label>
            <input
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={loading}
          >
            {loading ? '🔄 Logging in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
};
