import { useEffect, useRef, useState } from 'react';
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
 * Struktur menu mengikuti struktur informasi aplikasi (TEPAT tiga menu):
 *
 *   Dashboard          — tanpa submenu, langsung ke /dashboard
 *   Purchasing         — 1 submenu: Sheet PO 2026
 *   Smart Multi-OCR    — 1 submenu: Konversi Dokumen
 *
 * Pengaturan akun TIDAK menjadi menu keempat: ia dibuka dari menu pengguna
 * di header (klik nama/avatar di kanan atas). Sidebar sengaja dijaga tetap
 * tiga supaya struktur navigasi tidak melebar.
 *
 * Item tanpa anak dirender sebagai tautan biasa (tanpa chevron `has-arrow`),
 * jadi Dashboard satu klik dan tidak menyimpan state buka/tutup.
 *
 * SEMUA grup mulai TERTUTUP — termasuk grup yang memuat route aktif. Ini
 * perilaku yang diminta: sidebar yang membuka sendiri submenu dianggap
 * berisik karena tinggi menu berubah-ubah setiap kali berpindah halaman.
 * Judul grup tetap menandai dirinya aktif (`mm-active`) supaya posisi
 * pengguna masih terbaca, dan submenu dibuka hanya lewat klik.
 *
 * `mm-collapse` adalah class DASAR yang membuat submenu tersembunyi
 * (`.metismenu .mm-collapse:not(.mm-show) { display: none }`); `mm-show`
 * menampilkannya. Tanpa `mm-collapse` seluruh submenu selalu terlihat —
 * itu bukan perilaku plugin, itu aturan CSS metisMenu.min.css.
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
  const { closeMobileNav, mobileNavOpen } = useTheme();
  const navRef = useRef(null);

  // Semua grup tertutup saat pertama dimuat. State diinisialisasi dari daftar
  // grup (bukan dari pathname) supaya perilakunya tidak bergantung pada
  // halaman apa yang sedang dibuka.
  const [open, setOpen] = useState(() => {
    const initial = {};
    for (const group of GROUPS) initial[group.id] = false;
    return initial;
  });

  // Tutup SEMUA submenu setiap kali route berubah? Tidak.
  //
  // Sebelumnya ada efek yang MEMBUKA grup berisi route aktif di setiap
  // navigasi. Itu dibuang sesuai permintaan: submenu hanya dibuka lewat
  // klik. Efek yang menutup semua grup di setiap navigasi juga sengaja
  // tidak dipasang — mengklik submenu akan langsung melipat grup yang baru
  // saja dibuka, dan pengguna kehilangan penanda posisinya.

  // Di layar mobile, klik di luar panel (atau tombol toggle) menutup drawer.
  // Listener hanya aktif saat drawer terbuka agar tidak membebani halaman.
  useEffect(() => {
    if (!mobileNavOpen) return undefined;

    const onPointerDown = (e) => {
      if (navRef.current && navRef.current.contains(e.target)) return;
      if (e.target.closest && e.target.closest('.po-nav-control')) return;
      closeMobileNav();
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [mobileNavOpen, closeMobileNav]);

  return (
    <div className="deznav" ref={navRef}>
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

                <ul className={`mm-collapse ${isOpen ? 'mm-show' : ''}`.trim()} aria-expanded={isOpen}>
                  {group.children.map((child) => (
                    <li key={child.path}>
                      <NavLink
                        to={child.path}
                        className={({ isActive }) => (isActive ? 'mm-active' : '')}
                        onClick={() => {
                          closeMobileNav();
                          // Tujuan klik sudah tercapai — biarkan submenu
                          // melipat lagi. Tanpa ini, di mode `mini` submenu
                          // tetap terbuka dan menutupi judul kartu di
                          // bawahnya karena ia `position: absolute`.
                          setOpen((prev) => ({ ...prev, [group.id]: false }));
                        }}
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
