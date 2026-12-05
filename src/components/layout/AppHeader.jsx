import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../../contexts/ThemeContext.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import KursTicker from '../ui/KursTicker.jsx';
import { HeaderClock } from '../ui/Clock.jsx';

/**
 * Topbar W3Admin: `div.header > div.header-content > nav.navbar`.
 *
 * Berisi judul halaman aktif, ticker kurs, sync manual, aksi utama, toggle
 * tema, dan menu pengguna. Hamburger drawer ada di NavHeader (satu kontrol
 * per aksi).
 *
 * Menu pengguna dikendalikan React, bukan plugin Bootstrap: Bootstrap JS
 * tidak dimuat di aplikasi ini. Perilaku yang dijaga sama seperti dropdown
 * native — Escape menutup, klik di luar menutup, fokus kembali ke tombol.
 */
function UserMenu() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const initial = (user?.name || user?.username || '?').slice(0, 1).toUpperCase();

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="po-user" ref={wrapRef}>
      <button
        type="button"
        ref={buttonRef}
        className={`po-user-btn ${open ? 'is-open' : ''}`.trim()}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Menu akun ${user?.username || ''}`}
        title={user?.name || user?.username || 'Akun'}
      >
        <span className="po-user-avatar" aria-hidden="true">
          {initial}
        </span>
        <span className="po-user-name d-none d-xl-inline">
          {user?.name || user?.username}
        </span>
        <i className={`bi bi-chevron-down po-user-caret ${open ? 'is-up' : ''}`.trim()} aria-hidden="true" />
      </button>

      {open && (
        <div className="po-user-menu" role="menu" aria-label="Menu akun">
          <div className="po-user-head">
            <p className="po-user-head-name mb-0">{user?.name || user?.username}</p>
            <p className="po-user-head-meta mb-0">
              <span className="mono">@{user?.username}</span>
              <span aria-hidden="true"> · </span>
              {isAdmin ? 'Admin' : 'Hanya lihat'}
            </p>
          </div>

          <Link to="/settings" className="po-user-item" role="menuitem" onClick={() => setOpen(false)}>
            <i className="bi bi-gear" aria-hidden="true" />
            Pengaturan
          </Link>

          <button type="button" className="po-user-item is-danger" role="menuitem" onClick={handleLogout}>
            <i className="bi bi-box-arrow-right" aria-hidden="true" />
            Keluar
          </button>
        </div>
      )}
    </div>
  );
}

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
                <li className="nav-item d-none d-md-flex">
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

              <li className="nav-item">
                <UserMenu />
              </li>
            </ul>
          </div>
        </nav>
      </div>
    </div>
  );
}
