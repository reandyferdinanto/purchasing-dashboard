import { formatDate, formatNumber } from '../../lib/format.js';

/**
 * Kartu "Sumber data" — status cache, waktu sinkron, dan tombol muat ulang.
 *
 * Dipakai di Dashboard dan Sheet PO 2026 supaya pengguna melihat asal angka
 * yang sama di kedua halaman. Sebelumnya kartu ini hanya ada di Dashboard,
 * sehingga saat ringkasan PO dipindah ke halaman tabel statusnya hilang.
 *
 * `compact` menyembunyikan baris "baris terbaca" & catatan kaki — dipakai di
 * Dashboard, tempat jumlah baris tidak relevan (tidak ada tabel di sana).
 */
export default function DataSourceCard({
  stats,
  lastLoadedAt,
  totalRows,
  onReload,
  loading = false,
  compact = false,
}) {
  return (
    <div className="card po-source-card mb-0">
      <div className="card-body">
        <span className="po-card-sub d-block mb-2">Sumber data</span>

        <ul className="po-source-list">
          <li>
            <i className="bi bi-google" aria-hidden="true" /> Google Sheets
            <span className="po-text-muted">PO 2026</span>
          </li>
          <li>
            <i className="bi bi-hdd-network" aria-hidden="true" /> Cache lokal
            <span className="po-text-muted">
              {stats?.syncedAt ? new Date(stats.syncedAt).toLocaleString('id-ID') : '—'}
            </span>
          </li>
          {!compact && (
            <li>
              <i className="bi bi-list-ol" aria-hidden="true" /> Baris terbaca
              <span className="po-text-muted">{formatNumber(totalRows || 0)}</span>
            </li>
          )}
          <li>
            <i className="bi bi-clock-history" aria-hidden="true" /> Dimuat ulang
            <span className="po-text-muted">
              {lastLoadedAt ? lastLoadedAt.toLocaleTimeString('id-ID') : '—'}
            </span>
          </li>
        </ul>

        <button
          type="button"
          className="btn btn-outline-primary btn-sm w-100 mt-2"
          onClick={onReload}
          disabled={loading}
        >
          <i
            className={`bi ${loading ? 'bi-arrow-repeat spin' : 'bi-arrow-clockwise'} me-1`}
            aria-hidden="true"
          />
          {loading ? 'Memuat…' : 'Muat ulang data'}
        </button>

        {!compact && stats?.syncedAt && (
          <p className="po-source-footnote mb-0">
            Sinkron terakhir {formatDate(String(stats.syncedAt).slice(0, 10))}
          </p>
        )}
      </div>
    </div>
  );
}
