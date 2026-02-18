export const Navbar = ({ title, societyName }) => {
  const userRole = localStorage.getItem('user_role');

  return (
    <div className="navbar">
      <div>
        <h1 className="navbar-title">{title}</h1>
        {societyName && <div style={{ fontSize: '14px', color: 'var(--color-text-light)', marginTop: '4px' }}>Society: <strong>{societyName}</strong></div>}
      </div>
      <div className="navbar-right">
        <span className="user-badge">{userRole}</span>
      </div>
    </div>
  );
};
