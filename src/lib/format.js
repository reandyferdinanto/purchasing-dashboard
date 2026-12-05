/**
 * Helper format bersama.
 *
 * Sebelumnya `formatRupiah` didefinisikan 10x di file berbeda dan
 * `DIVISI_OPTIONS` 2x. Di sini semuanya jadi satu sumber.
 */

export function formatRupiah(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return 'Rp 0';
  return 'Rp ' + num.toLocaleString('id-ID');
}

/** Rupiah ringkas untuk kartu KPI: Rp 1,2 M / Rp 340,5 jt / Rp 12,3 rb */
export function formatRupiahShort(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num) || num === 0) return 'Rp 0';
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  if (abs >= 1_000) return `${sign}Rp ${(abs / 1_000).toFixed(1).replace('.', ',')} rb`;
  return `${sign}Rp ${abs.toLocaleString('id-ID')}`;
}

export function formatNumber(value, digits = 0) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function formatPercent(value, digits = 1) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return '0%';
  return `${num.toFixed(digits).replace('.', ',')}%`;
}

/**
 * Nilai kurs dari backend bisa berupa angka (`18431`) ATAU string yang sudah
 * diformat gaya Indonesia (`'18.431'`). `Number('18.431')` menghasilkan 18,
 * jadi titik ribuan harus dibuang lebih dulu.
 *
 *   kursNumber(18431)      -> 18431
 *   kursNumber('18.431')   -> 18431
 *   kursNumber('18431')    -> 18431
 *   kursNumber('18.431,5') -> 18431.5
 *   kursNumber('')         -> 0
 */
export function kursNumber(value) {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;

  const str = String(value).trim();
  if (!str) return 0;

  // Buang pemisah ribuan titik; koma diperlakukan sebagai desimal.
  const normalized = str.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '');
  const num = Number(normalized);
  return Number.isFinite(num) ? num : 0;
}

/** '14/10/2026' -> '14 Okt 2026'. String tak dikenal dikembalikan apa adanya. */
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function formatDate(value) {
  if (!value) return '—';
  const str = String(value).trim();
  if (!str || str === '-') return '—';

  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    const monthIdx = Number(m) - 1;
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${Number(d)} ${MONTH_SHORT[monthIdx]} ${y}`;
    }
  }

  const iso = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const [, y, m, d] = iso;
    const monthIdx = Number(m) - 1;
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${Number(d)} ${MONTH_SHORT[monthIdx]} ${y}`;
    }
  }

  return str;
}

export function todayStr() {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${now.getFullYear()}`;
}

export function formatFileSize(bytes) {
  const num = Number(bytes || 0);
  if (!num) return '0 KB';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(0)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

export const DIVISI_OPTIONS = [
  'Purchasing',
  'Gudang / Warehouse',
  'Maintenance / Workshop',
  'Produksi',
  'Operasional / Lapangan',
  'IT & Sistem',
  'Umum / GA',
];

export const STATUS_OPTIONS = ['ALL', 'Open', 'Close', 'Pending', 'Cancelled'];

/**
 * Normalisasi status PO menjadi 4 nilai kanonik.
 * Backend mengirim variasi ('Lunas', 'done', 'batal', ...) — lihat
 * `matchStatus` di src/routes/apiRoutes.js.
 */
export function normalizeStatus(status) {
  const s = String(status || '').toLowerCase().trim();
  if (!s) return 'Open';
  if (s.startsWith('clos') || s === 'lunas' || s === 'done' || s === 'selesai') return 'Close';
  if (s.startsWith('pend') || s === 'hold' || s === 'menunggu') return 'Pending';
  if (s.startsWith('cancel') || s === 'batal') return 'Cancelled';
  return 'Open';
}

/** Kelas badge W3Admin untuk status PO. */
export function statusBadgeClass(status) {
  switch (normalizeStatus(status)) {
    case 'Close':
      return 'badge-success';
    case 'Pending':
      return 'badge-warning';
    case 'Cancelled':
      return 'badge-danger';
    default:
      return 'badge-info';
  }
}
