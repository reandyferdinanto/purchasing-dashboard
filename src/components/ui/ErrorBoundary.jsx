import { Component } from 'react';

/**
 * Menangkap error render agar satu komponen rusak tidak mengosongkan
 * seluruh dashboard (menampilkan layar putih tanpa penjelasan).
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Render error:', error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="po-empty" role="alert">
        <i className="bi bi-bug" aria-hidden="true" />
        <p className="mb-1 fw-bold">Terjadi kesalahan pada tampilan</p>
        <p className="mb-2 mono" style={{ fontSize: '0.75rem' }}>
          {error.message}
        </p>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => this.setState({ error: null })}>
          Coba render ulang
        </button>
      </div>
    );
  }
}
