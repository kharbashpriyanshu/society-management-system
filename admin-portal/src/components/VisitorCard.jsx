export const VisitorCard = ({ visitor, onApprove, isResident = false }) => {
  const getRiskColor = (riskLevel) => {
    if (!riskLevel) return 'badge-primary';
    const level = riskLevel.toLowerCase();
    if (level === 'low') return 'badge-risk-low';
    if (level === 'medium') return 'badge-risk-medium';
    if (level === 'high') return 'badge-risk-high';
    return 'badge-primary';
  };

  const getStatusColor = (status) => {
    const s = status?.toLowerCase();
    if (s === 'approved') return 'badge-success';
    if (s === 'rejected') return 'badge-danger';
    if (s === 'pending') return 'badge-warning';
    return 'badge-primary';
  };

  return (
    <div className="card">
      <div style={{ marginBottom: '12px' }}>
        <div style={{ fontSize: 'var(--font-size-lg)', fontWeight: '600' }}>
          {visitor.name}
        </div>
        <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)' }}>
          Purpose: {visitor.purpose}
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {visitor.risk_level && (
          <span className={`badge ${getRiskColor(visitor.risk_level)}`}>
            Risk: {visitor.risk_level}
          </span>
        )}
        <span className={`badge ${getStatusColor(visitor.status)}`}>
          {visitor.status}
        </span>
      </div>

      {visitor.ai_comment && (
        <div style={{
          marginTop: '12px',
          padding: '8px 12px',
          backgroundColor: 'rgba(58, 111, 111, 0.05)',
          borderRadius: 'var(--radius)',
          fontSize: 'var(--font-size-sm)',
          fontStyle: 'italic',
          color: 'var(--color-text-light)',
        }}>
          💭 {visitor.ai_comment}
        </div>
      )}

      {visitor.qr_code && (
        <div style={{ marginTop: '12px', textAlign: 'center' }}>
          <img
            src={visitor.qr_code}
            alt="QR Code"
            style={{
              width: '150px',
              height: '150px',
              borderRadius: 'var(--radius)',
              border: '2px solid var(--color-primary)',
            }}
          />
        </div>
      )}

      {visitor.entry_time && (
        <div style={{
          marginTop: '12px',
          fontSize: 'var(--font-size-sm)',
          color: 'var(--color-text-light)',
        }}>
          <div>⏰ Entry: {new Date(visitor.entry_time).toLocaleString()}</div>
          {visitor.exit_time && (
            <div>🚪 Exit: {new Date(visitor.exit_time).toLocaleString()}</div>
          )}
        </div>
      )}

      {isResident && visitor.status === 'pending' && onApprove && (
        <button
          className="btn btn-primary btn-sm"
          onClick={() => onApprove(visitor.id)}
          style={{ marginTop: '12px', width: '100%' }}
        >
          Approve Visitor
        </button>
      )}
    </div>
  );
};
