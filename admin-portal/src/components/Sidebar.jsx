import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

export const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const userRole = localStorage.getItem('user_role');
  const [isExpanded, setIsExpanded] = useState(true);

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('user_role');
    localStorage.removeItem('user_id');
    // Redirect to login
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  const navigationItems = {
    guard: [
      { label: 'Dashboard', path: '/guard' },
    ],
    resident: [
      { label: 'Dashboard', path: '/resident' },
    ],
    admin: [
      { label: 'Dashboard', path: '/admin' },
      { label: 'Manage Users', path: '/society-manager' },
    ],
    society_manager: [
      { label: 'Dashboard', path: '/society-manager' },
    ],
  };

  const items = navigationItems[userRole] || [];

  return (
    <div className="sidebar">
      <div className="sidebar-logo">
        🔐 SMS
      </div>

      <nav className="sidebar-nav">
        {items.map((item) => (
          <button
            key={item.path}
            className={`nav-link ${isActive(item.path) ? 'active' : ''}`}
            onClick={() => navigate(item.path)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="user-info">
          <div style={{ fontWeight: '600' }}>Role</div>
          <div style={{ textTransform: 'capitalize' }}>{userRole}</div>
        </div>
        <button className="logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </div>
  );
};
