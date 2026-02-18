export const VisitorCard = ({ visitor, onApprove, isResident = false }) => {
  const STATIC_BASE_URL = import.meta.env.VITE_STATIC_BASE_URL || import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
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
          📞 {visitor.phone_number}
        </div>
        <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)' }}>
          🪪 ID: {visitor.id_proof}
        </div>
        {visitor.id_proof_image_path && (
          <div style={{ marginTop: '8px' }}>
            {visitor.id_proof_image_path.toLowerCase().endsWith('.pdf') ? (
              <a
                href={`${STATIC_BASE_URL}/${visitor.id_proof_image_path}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--color-primary)', textDecoration: 'none', fontSize: 'var(--font-size-sm)' }}
              >
                📄 View ID Document
              </a>
            ) : (
              <img
                src={`${STATIC_BASE_URL}/${visitor.id_proof_image_path}`}
                alt="ID Proof"
                style={{
                  maxWidth: '100%',
                  height: 'auto',
                  maxHeight: '200px',
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--color-border)',
                  cursor: 'pointer',
                }}
                onClick={() => window.open(`${STATIC_BASE_URL}/${visitor.id_proof_image_path}`, '_blank')}
                title="Click to view full size"
              />
            )}
          </div>
        )}
        <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)', marginTop: '4px' }}>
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

      {visitor.guard_comments && (
        <div style={{
          marginTop: '12px',
          padding: '8px 12px',
          backgroundColor: 'rgba(255, 165, 0, 0.05)',
          borderRadius: 'var(--radius)',
          fontSize: 'var(--font-size-sm)',
          borderLeft: '3px solid #FFA500',
          color: 'var(--color-text-light)',
        }}>
          🛡️ Guard Note: {visitor.guard_comments}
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


