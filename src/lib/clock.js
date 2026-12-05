import { useSyncExternalStore } from 'react';

/**
 * Sumber waktu bersama untuk seluruh aplikasi.
 *
 * Kenapa tidak cukup `setInterval` di dalam komponen:
 *   - Header dan kartu dashboard menampilkan jam yang sama. Dua interval
 *     terpisah pasti meleset beberapa milidetik, sehingga satu jam bisa
 *     menunjukkan 14:30 sementara yang lain 14:29 pada saat pergantian menit,
 *     dan titik duanya berkedip bergantian.
 *   - Interval baru berdetak saat komponen dipasang, jadi fasenya acak.
 *     Jam yang dipasang pada detik ganjil berkedip kebalikan dari jam yang
 *     dipasang pada detik genap.
 *
 * Karena itu semua komponen berlangganan ke satu timer (`subscribe`) dan
 * membaca satu nilai snapshot. Timer hanya hidup saat ada pelanggan, jadi
 * tidak ada pekerjaan sia-sia di halaman yang tidak menampilkan jam.
 *
 * Timer diselaraskan ke awal detik berikutnya, bukan `setInterval(1000)`.
 * `setInterval` menumpuk drifts: setelah beberapa jam nilai yang ditampilkan
 * bisa meleset beberapa detik dari jam sistem. Penjadwalan ulang berdasarkan
 * `Date.now()` membuat setiap detak kembali segaris.
 */

/** Zona waktu Indonesia → singkatan baku. Di luar daftar ini tidak ditampilkan. */
const TZ_LABEL = {
  'Asia/Jakarta': 'WIB',
  'Asia/Pontianak': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

const listeners = new Set();

/** Dibulatkan ke detik penuh supaya snapshot hanya berubah 1x per detik. */
function toSecond(ms) {
  return Math.floor(ms / 1000) * 1000;
}

let snapshot = toSecond(Date.now());
let timer = null;

function notify() {
  const next = toSecond(Date.now());
  if (next === snapshot) return;
  snapshot = next;
  for (const cb of listeners) cb();
}

function schedule() {
  const delay = 1000 - (Date.now() % 1000);
  timer = setTimeout(() => {
    notify();
    if (listeners.size > 0) schedule();
    else timer = null;
  }, delay);
}

/**
 * Browser menahan timer di tab latar, jadi jam bisa tertinggal sampai satu
 * menit saat tab kembali dilihat. Sinkronkan ulang begitu tab terlihat.
 */
function resyncOnVisible() {
  if (document.visibilityState !== 'visible') return;
  notify();
  if (listeners.size > 0) {
    if (timer) clearTimeout(timer);
    schedule();
  }
}

function subscribe(cb) {
  if (listeners.size === 0) {
    document.addEventListener('visibilitychange', resyncOnVisible);
    schedule();
  }
  listeners.add(cb);

  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) {
      document.removeEventListener('visibilitychange', resyncOnVisible);
      if (timer) clearTimeout(timer);
      timer = null;
    }
  };
}

function getSnapshot() {
  return snapshot;
}

/** Detik terakhir (epoch ms) — berubah sekali per detik. */
export function useClock() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Pecah waktu menjadi bagian yang ditampilkan.
 *
 * `dim` adalah fase kedipan titik dua. Nilainya dihitung dari detik
 * sebenarnya, bukan dari animasi CSS, sehingga semua jam di halaman berkedip
 * serempak dan selaras dengan jam dinding.
 */
export function clockParts(ms) {
  const date = new Date(ms);
  return {
    hh: String(date.getHours()).padStart(2, '0'),
    mm: String(date.getMinutes()).padStart(2, '0'),
    dim: Math.floor(ms / 1000) % 2 === 0,
    date,
  };
}

/** "Sabtu, 5 Desember 2026" */
export function formatClockDate(date) {
  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** "WIB" / "WITA" / "WIT", atau string kosong bila zona tidak dikenali. */
export function timezoneLabel() {
  try {
    return TZ_LABEL[Intl.DateTimeFormat().resolvedOptions().timeZone] || '';
  } catch {
    return '';
  }
}
