import { useClock, clockParts, formatClockDate, timezoneLabel } from '../../lib/clock.js';

/**
 * Jam digital.
 *
 * Dua bentuk, satu sumber waktu (`lib/clock.js`):
 *   - `HeaderClock`    — kecil, di baris atas semua halaman.
 *   - `DashboardClock` — besar, kartu tersendiri di dashboard, dengan tanggal
 *                        di bawahnya.
 *
 * Aturan tampilan:
 *   - Detik tidak pernah ditampilkan. Yang berkedip hanya titik dua, sekali
 *     per detik, sebagai penanda bahwa jam berjalan. Ini sesuai permintaan dan
 *     juga lebih tenang dibaca daripada angka detik yang berubah terus.
 *   - Fase kedipan dihitung dari detik epoch, bukan dari animasi CSS, supaya
 *     jam di header dan jam di dashboard berkedip serempak.
 *
 * Aksesibilitas: angka jam ditandai `aria-hidden`, lalu versi "HH:MM" tanpa
 * titik dua disediakan untuk pembaca layar. Tanpa itu pembaca layar akan
 * membaca "14 titik dua 30" atau membacakan ulang setiap detik bila sebelumnya
 * dipasangi aria-live.
 */

function pad(n) {
  return String(n).padStart(2, '0');
}

/** Nilai `datetime` untuk <time>: "2026-12-05T14:30" (waktu lokal). */
function isoLocal(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function Digits({ hh, mm, dim, className = '' }) {
  return (
    <span className={`po-clock-digits ${className}`.trim()} aria-hidden="true">
      <span className="po-clock-hh">{hh}</span>
      <span className={`po-clock-colon ${dim ? 'is-dim' : ''}`.trim()}>:</span>
      <span className="po-clock-mm">{mm}</span>
    </span>
  );
}

/** Jam ringkas di header — hanya HH:MM. */
export function HeaderClock({ className = '' }) {
  const now = useClock();
  const { hh, mm, dim, date } = clockParts(now);
  const tz = timezoneLabel();

  return (
    <span className={`po-clock-chip ${className}`.trim()}>
      <i className="bi bi-clock po-clock-chip-icon" aria-hidden="true" />
      <time dateTime={isoLocal(date)} className="po-clock-chip-time">
        <Digits hh={hh} mm={mm} dim={dim} />
        <span className="visually-hidden">
          {`Pukul ${hh} ${mm}${tz ? ` ${tz}` : ''}`}
        </span>
      </time>
    </span>
  );
}

/**
 * Jam besar untuk dashboard.
 *
 * Tanggal diletakkan di bawah jam, memakai huruf kapital awal dan nama hari
 * lengkap — di halaman ini tanggal dibaca untuk menentukan jatuh tempo dan
 * jadwal kirim, bukan sekadar hiasan.
 */
export function DashboardClock() {
  const now = useClock();
  const { hh, mm, dim, date } = clockParts(now);
  const tz = timezoneLabel();

  return (
    <div className="card mb-0">
      <div className="card-body po-clock-card">
        <div className="po-clock-head">
          <span className="po-clock-label">Waktu saat ini</span>
          {tz && <span className="po-clock-tz">{tz}</span>}
        </div>

        <time dateTime={isoLocal(date)} className="po-clock-time">
          <Digits hh={hh} mm={mm} dim={dim} className="po-clock-time-digits" />
          <span className="visually-hidden">
            {`Pukul ${hh} ${mm}${tz ? ` ${tz}` : ''}`}
          </span>
        </time>

        <p className="po-clock-date mb-0">{formatClockDate(date)}</p>
      </div>
    </div>
  );
}
