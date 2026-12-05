import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useTheme } from '../../contexts/ThemeContext.jsx';

/**
 * Nav header (brand + tombol sidebar) — `div.nav-header` W3Admin.
 *
 * Satu tombol, ikon mengikuti aksi:
 *
 *   desktop full  → panah kiri  (perkecil sidebar ke `mini`)
 *   desktop mini  → panah kanan (perlebar sidebar ke `full`)
 *   mobile tutup  → ikon daftar (buka drawer)
 *   mobile buka   → panah kiri  (tutup drawer)
 *
 * Arah ikon selalu menunjuk ke arah gerak panel, bukan sekadar hiasan.
 */
export default function NavHeader() {
  const { sidebarStyle, mobileNavOpen, toggleSidebar, toggleMobileNav, closeMobileNav } = useTheme();

  const isOverlay = sidebarStyle === 'overlay';
  const isMini = sidebarStyle === 'mini';

  const label = isOverlay
    ? mobileNavOpen
      ? 'Tutup menu'
      : 'Buka menu'
    : isMini
      ? 'Perlebar sidebar'
      : 'Perkecil sidebar';

  const handleClick = () => {
    if (isOverlay) toggleMobileNav();
    else toggleSidebar();
  };

  // Tutup drawer overlay dengan Escape.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') closeMobileNav();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [closeMobileNav]);

  /*
   * Ikon mengikuti aksi, bukan hiasan:
   *   overlay tertutup → daftar (buka menu)
   *   overlay terbuka  → panah kiri (tutup menu)
   *   desktop penuh    → panah kiri (perkecil sidebar)
   *   desktop mini     → panah kanan (perlebar sidebar)
   */
  const icon = isOverlay
    ? mobileNavOpen
      ? 'bi-arrow-left'
      : 'bi-list'
    : isMini
      ? 'bi-arrow-right'
      : 'bi-arrow-left';

  return (
    <div className="nav-header">
      <NavLink to="/dashboard" className="brand-logo" aria-label="Dashboard PO — beranda">
        <span className="po-brand-mark" aria-hidden="true">
          PO
        </span>
        <span className="po-brand-text">Purchasing</span>
      </NavLink>

      <button
        type="button"
        className={`nav-control po-nav-control${isMini ? ' is-back' : ''}`.trim()}
        aria-label={label}
        title={label}
        aria-expanded={isOverlay ? mobileNavOpen : !isMini}
        onClick={handleClick}
      >
        <i className={`bi ${icon} po-nav-back-glyph`} aria-hidden="true" />
      </button>
    </div>
  );
}
