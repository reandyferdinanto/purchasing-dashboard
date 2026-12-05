/**
 * tokens.js — pembaca token warna untuk kode JS.
 *
 * Sumber kebenaran warna tetap `styles/tokens.css` (+ variable template
 * W3Admin). Grafik recharts butuh nilai warna berupa string, bukan CSS
 * variable, jadi helper ini membacanya dari dokumen alih-alih menanam hex
 * di komponen.
 */

const FALLBACK = {
  axis: 'currentColor',
  grid: 'transparent',
  accent: 'currentColor',
};

/**
 * Baca satu CSS custom property dari `:root`.
 * @param {string} name nama variable, mis. `--primary`
 * @param {string} [fallback] dipakai bila variable tidak ada
 */
export function cssToken(name, fallback = '') {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name);
  return value.trim() || fallback;
}

/**
 * Palet grafik untuk tema aktif.
 *
 * `accent` sengaja memakai `--primary` yang sama dengan tombol/tab, supaya
 * grafik tidak memperkenalkan warna baru. `accentStrong` sedikit lebih gelap
 * pada mode terang agar garis terbaca di atas latar putih.
 */
export function chartPalette(isDark) {
  return {
    // Label sumbu harus memakai token sisi gelap saat mode gelap; token terang
    // (#646464) hanya 2.4:1 di atas kartu gelap.
    axis: cssToken(isDark ? '--po-dark-muted' : '--po-subtle', FALLBACK.axis),
    grid: cssToken(isDark ? '--po-dark-3' : '--po-surface-2', FALLBACK.grid),
    accent: cssToken('--primary', FALLBACK.accent),
    accentStrong: cssToken(isDark ? '--primary' : '--primary-dark', FALLBACK.accent),
    up: cssToken('--po-danger-pastel', FALLBACK.accent),
    down: cssToken('--po-success', FALLBACK.accent),
    accentFlat: cssToken('--po-lime', FALLBACK.accent),
  };
}
