import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_THEME = 'botpo.theme';
const STORAGE_SIDEBAR = 'botpo.sidebar';

const ThemeContext = createContext(null);

function readStored(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : raw;
  } catch {
    return fallback;
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage bisa diblokir di mode privat — abaikan */
  }
}

/**
 * Resolusi `data-sidebar-style`.
 *
 *   < 768px   → `overlay` (drawer). Tidak ada ruang untuk sidebar tetap.
 *   >= 768px  → pilihan user (`full` | `mini`).
 *
 * Nilai awal pilihan user diambil dari lebar layar saat pertama dibuka:
 * tablet (< 1200px) mulai dari `mini`, desktop mulai dari `full`. Setelah itu
 * tombol di nav-header bisa memperlebar/memperkecil kapan saja — termasuk di
 * tablet, karena template versi asli memaksa `mini` dan membuat tombol
 * perlebar tidak berfungsi di sana.
 */
function resolveSidebarStyle(preferred) {
  const w = window.innerWidth;
  if (w < 768) return 'overlay';
  return preferred === 'mini' ? 'mini' : 'full';
}

function defaultSidebarPreference() {
  return window.innerWidth < 1200 ? 'mini' : 'full';
}

/**
 * Sumber tunggal tema & layout.
 *
 * W3Admin menggerakkan seluruh tampilan lewat atribut di <body>:
 *   data-theme-version = light | dark
 *   data-sidebar-style = full | mini | overlay
 * sehingga tidak ada prop `isDark` yang perlu di-drill ke komponen.
 * style.css memuat 3.115 selektor `data-theme-version`, jadi dark mode
 * tidak butuh CSS tambahan.
 */
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => readStored(STORAGE_THEME, 'light'));
  const [preferredSidebar, setPreferredSidebar] = useState(() =>
    readStored(STORAGE_SIDEBAR, defaultSidebarPreference())
  );
  const [resolvedSidebar, setResolvedSidebar] = useState(() =>
    resolveSidebarStyle(readStored(STORAGE_SIDEBAR, defaultSidebarPreference()))
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    document.body.setAttribute('data-theme-version', theme);
    writeStored(STORAGE_THEME, theme);
  }, [theme]);

  useEffect(() => {
    const apply = () => setResolvedSidebar(resolveSidebarStyle(preferredSidebar));
    apply();
    writeStored(STORAGE_SIDEBAR, preferredSidebar);

    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [preferredSidebar]);

  useEffect(() => {
    document.body.setAttribute('data-sidebar-style', resolvedSidebar);

    // Di breakpoint < 1200 template memaksa layout vertikal + container wide
    document.body.setAttribute('data-layout', 'vertical');
    if (window.innerWidth < 1200) document.body.setAttribute('data-container', 'wide');

    // Saat sidebar kembali penuh, tutup drawer mobile
    if (!['overlay', 'mini'].includes(resolvedSidebar)) {
      document.getElementById('main-wrapper')?.classList.remove('menu-toggle');
      setMobileNavOpen(false);
    }
  }, [resolvedSidebar]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  /** Berlaku untuk desktop ≥1200px; di bawah itu template memaksa mini/overlay. */
  const toggleSidebar = useCallback(() => {
    setPreferredSidebar((prev) => (prev === 'mini' ? 'full' : 'mini'));
  }, []);

  const /** Buka/tutup drawer sidebar (mobile & tablet): class `.menu-toggle` pada #main-wrapper */
    toggleMobileNav = useCallback(() => {
      setMobileNavOpen((prev) => {
        const next = !prev;
        const wrapper = document.getElementById('main-wrapper');
        if (wrapper) wrapper.classList.toggle('menu-toggle', next);
        return next;
      });
    }, []);

  const closeMobileNav = useCallback(() => {
    setMobileNavOpen(false);
    document.getElementById('main-wrapper')?.classList.remove('menu-toggle');
  }, []);

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === 'dark',
      sidebarStyle: resolvedSidebar,
      preferredSidebar,
      mobileNavOpen,
      toggleTheme,
      toggleSidebar,
      toggleMobileNav,
      closeMobileNav,
    }),
    [
      theme,
      resolvedSidebar,
      preferredSidebar,
      mobileNavOpen,
      toggleTheme,
      toggleSidebar,
      toggleMobileNav,
      closeMobileNav,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme harus dipakai di dalam <ThemeProvider>');
  return ctx;
}
