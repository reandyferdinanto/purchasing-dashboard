import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useTheme } from '../../contexts/ThemeContext.jsx';

/**
 * Nav header (brand + tombol sidebar) — `div.nav-header` W3Admin.
 *
 * Satu tombol untuk dua perilaku, menyesuaikan lebar layar:
 *
 *   >= 1200px (sidebar full)  → tombol berfungsi sebagai hamburger: mengecilkan
 *                               sidebar jadi `mini` (rel mini, 70px).
 *   mini (tablet / sudah dikecilkan) → ikon berubah menjadi panah balik dan
 *                               mengembalikan sidebar ke `full`.
 *   < 768px (overlay)         → tetap tombol drawer: membuka/menutup panel
 *                               sidebar yang menutupi konten.
 *
 * Template aslinya menaruh ikon panah balik di `<body class="menu-toggle">`,
 * tetapi karena state di sini dikelola React (bukan class body), ikon dipilih
 * langsung dari `sidebarStyle`.
 */
export default function NavHeader() {
  const { sidebarStyle, preferredSidebar, toggleSidebar, toggleMobileNav } = useTheme();

  const isOverlay = sidebarStyle === 'overlay';
  const isCollapsed = sidebarStyle === 'mini' || preferredSidebar === 'mini';

  const label = isOverlay
    ? 'Buka menu'
    : isCollapsed
      ? 'Perlebar sidebar'
      : 'Perkecil sidebar';

  const handleClick = () => {
    if (isOverlay) toggleMobileNav();
    else toggleSidebar();
  };

  // Tutup drawer overlay dengan Escape
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        document.getElementById('main-wrapper')?.classList.remove('menu-toggle');
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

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
        className={`nav-control po-nav-control${isCollapsed && !isOverlay ? ' is-back' : ''}`}
        aria-label={label}
        title={label}
        aria-expanded={!isCollapsed}
        onClick={handleClick}
      >
        {isCollapsed && !isOverlay ? (
          <i className="bi bi-arrow-left-short po-nav-back-glyph" aria-hidden="true" />
        ) : (
          <span className="hamburger" aria-hidden="true">
            <span className="line" />
            <span className="line" />
            <span className="line" />
          </span>
        )}
      </button>
    </div>
  );
}
