import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useTheme } from '../../contexts/ThemeContext.jsx';

/**
 * Sidebar W3Admin (`div.deznav > div.deznav-scroll > ul.metismenu`).
 *
 * Catatan teknis: plugin metisMenu berbasis jQuery TIDAK dipakai. Submenu
 * dikendalikan React dengan class `mm-show` / `mm-active` yang memang
 * disediakan metisMenu.min.css:
 *   .metismenu .mm-collapse:not(.mm-show) { display: none }
 *
 * Struktur menu mengikuti struktur informasi aplikasi:
 *
 *   Dashboard          — tanpa submenu, langsung ke /dashboard
 *   Purchasing         — 1 submenu: Sheet PO 2026
 *   Smart Multi-OCR    — 1 submenu: Konversi Dokumen
 *
 * Item tanpa anak dirender sebagai tautan biasa (tanpa chevron `has-arrow`),
 * jadi Dashboard satu klik dan tidak menyimpan state buka/tutup.
 */

const GROUPS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: 'bi-grid-1x2',
    path: '/dashboard',
    children: [],
  },
  {
    id: 'purchasing',
    label: 'Purchasing',
    icon: 'bi-cart-check',
    children: [{ path: '/po-2026', label: 'Sheet PO 2026', badgeKey: 'rows' }],
  },
  {
    id: 'ocr',
    label: 'Smart Multi-OCR',
    icon: 'bi-upc-scan',
    children: [{ path: '/multi-ocr', label: 'Konversi Dokumen' }],
  },
];

/** Cocok bila path sama persis atau berada di bawahnya. */
function matches(path, pathname) {
  return pathname === path || pathname.startsWith(`${path}/`);
}

function hasActiveChild(group, pathname) {
  return group.children.some((child) => matches(child.path, pathname));
}

export default function AppSidebar({ totalRows }) {
  const { pathname } = useLocation();
  const { closeMobileNav } = useTheme();

  const [open, setOpen] = useState(() => {
    const initial = {};
    for (const group of GROUPS) {
      initial[group.id] = hasActiveChild(group, pathname);
    }
    return initial;
  });

  // Buka grup yang memuat route aktif
  useEffect(() => {
    const activeGroup = GROUPS.find((group) => hasActiveChild(group, pathname));
    if (activeGroup) setOpen((prev) => ({ ...prev, [activeGroup.id]: true }));
  }, [pathname]);

  return (
    <div className="deznav">
      <div className="deznav-scroll">
        <ul className="metismenu" id="menu">
          {GROUPS.map((group) => {
            // --- Item datar: tidak punya submenu ---
            if (group.children.length === 0) {
              const isActive = matches(group.path, pathname);

              return (
                <li key={group.id} className={isActive ? 'mm-active' : ''}>
                  <NavLink
                    to={group.path}
                    className={({ isActive: navActive }) => (navActive ? 'mm-active' : '')}
                    onClick={closeMobileNav}
                    end
                  >
                    <div className="menu-icon">
                      {/* Ikon menu sengaja memakai <span>, bukan <i>: template
                          memaksa warna semua elemen i di dalam menu dengan
                          prioritas tertinggi, sehingga ikon aktif akan selalu
                          putih di atas lingkaran limau. */}
                      <span className={`bi ${group.icon} po-menu-glyph`} aria-hidden="true" />
                    </div>
                    <span className="nav-text">{group.label}</span>
                  </NavLink>
                </li>
              );
            }

            // --- Item bergrup: punya submenu ---
            const isOpen = Boolean(open[group.id]);
            const groupActive = hasActiveChild(group, pathname);

            return (
              <li key={group.id} className={groupActive ? 'mm-active' : ''}>
                <a
                  className="has-arrow"
                  href="#!"
                  role="button"
                  aria-expanded={isOpen}
                  onClick={(e) => {
                    e.preventDefault();
                    setOpen((prev) => ({ ...prev, [group.id]: !prev[group.id] }));
                  }}
                >
                  <div className="menu-icon">
                    <span className={`bi ${group.icon} po-menu-glyph`} aria-hidden="true" />
                  </div>
                  <span className="nav-text">{group.label}</span>
                </a>

                <ul className={isOpen ? 'mm-show' : ''} aria-expanded={isOpen}>
                  {group.children.map((child) => (
                    <li key={child.path}>
                      <NavLink
                        to={child.path}
                        className={({ isActive }) => (isActive ? 'mm-active' : '')}
                        onClick={closeMobileNav}
                      >
                        {child.label}
                        {child.badgeKey === 'rows' && totalRows > 0 ? (
                          <span className="po-nav-badge">{totalRows}</span>
                        ) : null}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
