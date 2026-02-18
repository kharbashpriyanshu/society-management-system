import { Component } from 'react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '100vh',
          backgroundColor: 'var(--color-bg)',
          padding: 'var(--spacing-lg)',
        }}>
          <div className="card" style={{ maxWidth: '400px', textAlign: 'center' }}>
            <h2 style={{ color: 'var(--color-error)', marginBottom: 'var(--spacing-lg)' }}>
              ⚠️ Something went wrong
            </h2>
            <p style={{ marginBottom: 'var(--spacing-lg)', color: 'var(--color-text-light)' }}>
              {this.state.error?.message || 'An unexpected error occurred'}
            </p>
            <button
              className="btn btn-primary"
              onClick={() => window.location.reload()}
              style={{ width: '100%' }}
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
