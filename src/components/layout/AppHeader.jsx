import { useTheme } from '../../contexts/ThemeContext.jsx';
import KursTicker from '../ui/KursTicker.jsx';
import { HeaderClock } from '../ui/Clock.jsx';

/**
 * Topbar W3Admin: `div.header > div.header-content > nav.navbar`.
 *
 * Berisi judul halaman aktif, ticker kurs, sync manual, aksi utama, dan
 * toggle tema. Hamburger drawer ada di NavHeader (satu kontrol per aksi).
 */
export default function AppHeader({
  title,
  subtitle,
  lastSync,
  kurs,
  onKursRefreshed,
  onSync,
  syncing = false,
  action = null,
}) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <div className="header">
      <div className="header-content">
        <nav className="navbar navbar-expand">
          <div className="collapse navbar-collapse justify-content-between">
            <div className="header-left po-header-left min-w-0">
              <div className="min-w-0">
                <h1 className="po-header-title text-truncate">{title}</h1>
                <p className="po-header-sub text-truncate">
                  <span className="po-sync-dot" aria-hidden="true" />
                  {subtitle || 'Live tracking PO · GRPO · Pembayaran'}
                  {lastSync && <span className="po-header-sync">· Sync {lastSync}</span>}
                </p>
              </div>
            </div>

            <ul className="navbar-nav header-right align-items-center">
              {/* Jam kecil hadir di SEMUA halaman, termasuk ponsel: petugas
                  gudang sering memakai aplikasi ini untuk mencatat jam terima
                  barang, jadi waktu harus terlihat tanpa membuka dashboard.
                  Ia diletakkan sebelum chip kurs karena kurs disembunyikan di
                  layar sempit sedangkan jam tidak. */}
              <li className="nav-item">
                <HeaderClock />
              </li>

              <li className="nav-item d-none d-lg-flex">
                <KursTicker data={kurs} onRefreshed={onKursRefreshed} />
              </li>

              {onSync && (
                <li className="nav-item">
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm po-header-btn"
                    onClick={onSync}
                    disabled={syncing}
                    title="Tarik ulang data dari Google Sheets"
                  >
                    <i
                      className={`bi ${syncing ? 'bi-arrow-repeat spin' : 'bi-cloud-download'} me-1`}
                      aria-hidden="true"
                    />
                    {syncing ? 'Sinkron…' : 'Sync'}
                  </button>
                </li>
              )}

              {action && <li className="nav-item">{action}</li>}

              <li className="nav-item">
                <button
                  type="button"
                  className="po-icon-btn"
                  onClick={toggleTheme}
                  aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
                  title={isDark ? 'Mode terang' : 'Mode gelap'}
                  aria-pressed={isDark}
                >
                  <i className={`bi ${isDark ? 'bi-sun' : 'bi-moon-stars'}`} aria-hidden="true" />
                </button>
              </li>
            </ul>
          </div>
        </nav>
      </div>
    </div>
  );
}
