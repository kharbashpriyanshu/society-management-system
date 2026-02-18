export const VisitorTable = ({
  visitors,
  onApprove,
  onReject,
  onManualEntry,
  onManualExit,
  currentPage,
  totalPages,
  onPageChange,
}) => {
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
    <div>
      <div className="table-wrapper" style={{ overflowX: 'auto' }}>
        <table className="table">
          <thead className="table-thead">
            <tr>
              <th className="table-th">Name</th>
              <th className="table-th">Phone</th>
              <th className="table-th">ID Proof</th>
              <th className="table-th">ID Image</th>
              <th className="table-th">Purpose</th>
              <th className="table-th">Risk Level</th>
              <th className="table-th">Guard Comments</th>
              <th className="table-th">Status</th>
              <th className="table-th">Entry Time</th>
              <th className="table-th">Exit Time</th>
              <th className="table-th">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visitors && visitors.length > 0 ? (
              visitors.map((visitor) => (
                <tr key={visitor.id}>
                  <td className="table-td">{visitor.name}</td>
                  <td className="table-td">{visitor.phone_number}</td>
                  <td className="table-td">{visitor.id_proof}</td>
                  <td className="table-td">
                    {visitor.id_proof_image_path ? (
                      visitor.id_proof_image_path.toLowerCase().endsWith('.pdf') ? (
                        <a
                          href={`${STATIC_BASE_URL}/${visitor.id_proof_image_path}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: 'var(--color-primary)', textDecoration: 'none' }}
                        >
                          📄 View
                        </a>
                      ) : (
                        <img
                          src={`${STATIC_BASE_URL}/${visitor.id_proof_image_path}`}
                          alt="ID"
                          style={{
                            width: '40px',
                            height: 'auto',
                            borderRadius: 'var(--radius)',
                            cursor: 'pointer',
                          }}
                          onClick={() => window.open(`${STATIC_BASE_URL}/${visitor.id_proof_image_path}`, '_blank')}
                          title="Click to view full size"
                        />
                      )
                    ) : (
                      <span style={{ color: 'var(--color-text-light)' }}>—</span>
                    )}
                  </td>
                  <td className="table-td">{visitor.purpose}</td>
                  <td className="table-td">
                    {visitor.risk_level ? (
                      <span className={`badge ${getRiskColor(visitor.risk_level)}`}>
                        {visitor.risk_level}
                      </span>
                    ) : (
                      <span className="badge badge-primary">—</span>
                    )}
                  </td>
                  <td className="table-td">
                    <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)' }}>
                      {visitor.guard_comments || '—'}
                    </span>
                  </td>
                  <td className="table-td">
                    <span className={`badge ${getStatusColor(visitor.status)}`}>
                      {visitor.status}
                    </span>
                  </td>
                  <td className="table-td">
                    {visitor.entry_time
                      ? new Date(visitor.entry_time).toLocaleString()
                      : '—'}
                  </td>
                  <td className="table-td">
                    {visitor.exit_time
                      ? new Date(visitor.exit_time).toLocaleString()
                      : '—'}
                  </td>
                  <td className="table-td">
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {visitor.status === 'pending' && onApprove && (
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => onApprove(visitor.id)}
                        >
                          Approve
                        </button>
                      )}
                      {visitor.status === 'pending' && onReject && (
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => onReject(visitor.id)}
                        >
                          Reject
                        </button>
                      )}
                      {visitor.status === 'approved' && !visitor.entry_time && onManualEntry && (
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => onManualEntry(visitor.id)}
                        >
                          Entry (No QR)
                        </button>
                      )}
                      {visitor.status === 'approved' && visitor.entry_time && !visitor.exit_time && onManualExit && (
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => onManualExit(visitor.id)}
                        >
                          Mark Exit
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="11" style={{ textAlign: 'center', padding: 'var(--spacing-lg)' }}>
                  No visitors found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '8px',
          marginTop: 'var(--spacing-lg)',
        }}>
          <button
            className="btn btn-outline btn-sm"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
          >
            Previous
          </button>
          <span style={{
            display: 'flex',
            alignItems: 'center',
            padding: '0 var(--spacing-md)',
            fontSize: 'var(--font-size-base)',
            fontWeight: '500',
          }}>
            Page {currentPage} of {totalPages}
          </span>
          <button
            className="btn btn-outline btn-sm"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};


