/**
 * State non-happy-path: loading, kosong, dan error.
 * Ketiganya wajib ada di setiap permukaan yang memanggil API.
 */

export function LoadingState({ message = 'Memuat data…' }) {
  return (
    <div className="po-loading" role="status" aria-live="polite">
      <div className="po-spinner" />
      <p className="mb-0">{message}</p>
    </div>
  );
}

export function EmptyState({ icon = 'bi-inbox', title = 'Belum ada data', message, action }) {
  return (
    <div className="po-empty">
      <i className={`bi ${icon}`} aria-hidden="true" />
      <p className="mb-1 fw-bold">{title}</p>
      {message && <p className="mb-2">{message}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message = 'Terjadi kesalahan saat memuat data.', onRetry, retryLabel = 'Coba lagi' }) {
  return (
    <div className="po-empty" role="alert">
      <i className="bi bi-exclamation-triangle" aria-hidden="true" />
      <p className="mb-1 fw-bold">Gagal memuat</p>
      <p className="mb-2">{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-primary btn-sm" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  );
}
