import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Segmented from '../ui/Segmented.jsx';
import { errorText } from '../../services/api.js';
import { getNewsFeed } from '../../services/news.js';

/**
 * Berita keuangan terkini dari CNBC Indonesia dan Detik Finance.
 *
 * Bentuk tampilan: carousel satu berita utama (foto besar + judul) dengan
 * strip thumbnail horizontal di bawahnya. Cara ini dipilih karena enam berita
 * bertumpuk membuat kartu setinggi kolom tetangganya padahal hanya dua yang
 * terbaca; sekarang satu berita dapat ruang foto yang layak dan sisanya tetap
 * terlihat sebagai pratinjau.
 *
 * Prinsip yang dipegang:
 *   - Putar-otomatis setiap 3 detik, TAPI selalu bisa dijeda. WCAG 2.2.2
 *     mewajibkan mekanisme jeda untuk konten yang bergerak lebih dari 5 detik;
 *     karena itu ada tombol jeda di header. Carousel juga berhenti saat fokus
 *     KEYBOARD masuk ke dalamnya (pengguna sedang memilih slide) dan saat tab
 *     tidak aktif. Pilihan jeda disimpan di localStorage supaya tidak berbalik
 *     sendiri setiap halaman dimuat ulang.
 *   - Jeda-saat-hover sengaja tidak dipakai: kursor sering beristirahat di atas
 *     kartu sambil bekerja, dan jeda-hover membuat putar-otomatis hampir tidak
 *     pernah berjalan.
 *   - Teks tidak pernah ditumpuk di atas foto. Foto berita berasal dari situs
 *     lain dengan kecerahan yang tak bisa dikendalikan; judul di bawah gambar
 *     selalu terbaca di kedua tema.
 *   - Thumbnail juga menjadi indikator posisi ("3 dari 6"), jadi tidak perlu
 *     titik-titik terpisah.
 *
 * Sumber RSS dipilih karena tidak butuh API key dan isinya sudah terkurasi
 * redaksi. Semua tautan membuka tab baru dengan `rel="noreferrer"`: aplikasi
 * ini internal dan tidak boleh memberi referrer ke situs berita.
 */

const FILTERS = [
  { value: 'all', label: 'Semua' },
  { value: 'cnbc', label: 'CNBC' },
  { value: 'detik', label: 'Detik' },
];

/** Jarak antar-slide. Juga dipakai sebagai durasi bilah progres (`--po-autoplay-ms`). */
const AUTOPLAY_MS = 3000;

const AUTOPLAY_PREF_KEY = 'botpo.news.autoplay';

/** Baca preferensi jeda. `'0'`/`'off'` = dijeda; selain itu jalan. */
function readAutoplayPref() {
  try {
    const raw = localStorage.getItem(AUTOPLAY_PREF_KEY);
    if (raw === 'off' || raw === '0') return false;
  } catch {
    // Mode privat / storage diblokir: anggap saja jalan.
  }
  return true;
}

function writeAutoplayPref(running) {
  try {
    localStorage.setItem(AUTOPLAY_PREF_KEY, running ? 'on' : 'off');
  } catch {
    // Tidak bisa menyimpan preferensi bukan alasan menghentikan carousel.
  }
}

/** "12 mnt lalu", "3 jam lalu", "2 hari lalu". */
function timeAgo(value) {
  if (!value) return '';
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return '';

  const diff = Math.max(0, Date.now() - then);
  const minutes = Math.round(diff / 60000);

  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} mnt lalu`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;

  const days = Math.round(hours / 24);
  if (days < 7) return `${days} hari lalu`;

  return new Date(then).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

/** Ikon cadangan saat artikel tidak punya gambar. */
function sourceIcon(sourceId) {
  return sourceId === 'cnbc' ? 'bi-graph-up-arrow' : 'bi-newspaper';
}

function SkeletonCarousel() {
  return (
    <div aria-hidden="true">
      {/* Bentuk kerangka harus sama dengan hero akhir: foto 16:9 di kiri,
          kolom judul di kanan. Kalau hanya satu balok selebar kartu,
          tata letak melompat saat data tiba. */}
      <div className="po-hero">
        <span className="po-hero-skeleton po-skeleton" />
        <div className="po-hero-body">
          <span className="po-skeleton po-skeleton-line" />
          <span className="po-skeleton po-skeleton-line is-short" />
        </div>
      </div>
      <div className="po-thumb-strip mt-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="po-thumb-skeleton po-skeleton" />
        ))}
      </div>
    </div>
  );
}

export default function NewsFeed({ limit = 6 }) {
  const [items, setItems] = useState([]);
  const [failed, setFailed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [updatedAt, setUpdatedAt] = useState(null);
  const [stale, setStale] = useState(false);
  const [index, setIndex] = useState(0);
  const [autoplay, setAutoplay] = useState(readAutoplayPref);
  // Dijeda sementara: kursor/fokus di atas carousel, atau tab tidak aktif.
  const [paused, setPaused] = useState(false);
  // Dipantau sebagai state, bukan dibaca sekali saat dipasang: pengguna bisa
  // mengubah preferensi sistem tanpa memuat ulang halaman, dan tombol jeda
  // harus ikut hilang supaya tidak menjadi tombol yang tidak bereaksi.
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  );

  const stripRef = useRef(null);
  const thumbRefs = useRef([]);

  const load = useCallback(async ({ force = false } = {}) => {
    setLoading(true);
    setError(null);

    try {
      const res = await getNewsFeed(['cnbc', 'detik'], { force });
      setItems(res.items || []);
      setFailed(res.failed || []);
      setUpdatedAt(new Date());
      setStale(Boolean(res.stale));

      if ((res.items || []).length === 0) {
        setError('Kedua sumber berita tidak mengembalikan artikel. Coba muat ulang beberapa saat lagi.');
      }
    } catch (err) {
      setError(errorText(err, 'Berita tidak dapat dimuat.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Detik menerbitkan belasan artikel per jam, CNBC beberapa per hari. Bila
  // daftar hanya diurutkan menurut waktu, enam slot teratas selalu terisi
  // Detik dan CNBC tidak pernah terlihat. Saat filter "Semua", ambil
  // bergantian satu per satu dari tiap sumber (yang lebih baru dulu di
  // dalam sumbernya), sisa slot diisi artikel terbaru lain.
  const visible = useMemo(() => {
    if (filter !== 'all') {
      return items.filter((item) => item.sourceId === filter).slice(0, limit);
    }

    const buckets = new Map();
    for (const item of items) {
      const list = buckets.get(item.sourceId) || [];
      list.push(item);
      buckets.set(item.sourceId, list);
    }

    const queues = [...buckets.values()];
    const mixed = [];
    let exhausted = false;
    while (mixed.length < limit && !exhausted) {
      exhausted = true;
      for (const queue of queues) {
        if (queue.length === 0) continue;
        mixed.push(queue.shift());
        exhausted = false;
        if (mixed.length >= limit) break;
      }
    }

    return mixed;
  }, [items, filter, limit]);

  const total = visible.length;
  const safeIndex = total === 0 ? 0 : Math.min(index, total - 1);
  const active = visible[safeIndex];

  // Ganti filter atau muat ulang bisa menyisakan indeks melewati panjang
  // daftar baru, yang membuat carousel tampil kosong tanpa sebab.
  useEffect(() => {
    setIndex(0);
  }, [filter, total]);

  const goTo = useCallback(
    (next) => {
      if (total === 0) return;
      setIndex(((next % total) + total) % total);
    },
    [total]
  );

  const toggleAutoplay = () => {
    setAutoplay((on) => {
      writeAutoplayPref(!on);
      // Saat pengguna menekan "mainkan", jeda karena kursor (yang mungkin
      // masih berada di tombol) tidak boleh langsung membekukannya lagi.
      if (!on) setPaused(false);
      return !on;
    });
  };

  /* Putar-otomatis.
     Satu-satunya timer di komponen ini; tidak ada `setInterval` di tempat
     lain. Efek ini sengaja bergantung pada `safeIndex` supaya hitungan 3 detik
     dimulai ulang setiap slide berganti — termasuk saat pengguna menekan
     panah sendiri. Tanpa itu slide yang baru dipilih manual bisa langsung
     terlempar 200 ms kemudian.

     Berhenti bila: pengguna menjeda, jumlah slide < 2, kursor/fokus di atas
     carousel (pengguna sedang membaca judul), tab tidak aktif, atau sistem
     meminta kurangi gerak. */
  useEffect(() => {
    if (!autoplay || paused || total < 2 || reducedMotion) return undefined;
    if (typeof document !== 'undefined' && document.hidden) return undefined;

    const timer = window.setTimeout(() => goTo(safeIndex + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [autoplay, paused, total, safeIndex, goTo, reducedMotion]);

  // Tanpa ini, timer yang sedang berjalan tetap menghitung saat tab
  // ditinggalkan dan slide sudah bergeser beberapa kali ketika pengguna
  // kembali. `visibilitychange` memaksa efek di atas dievaluasi ulang.
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;

    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Ikuti perubahan preferensi "kurangi gerak" dari sistem operasi.
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return undefined;

    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Geser strip thumbnail ke tengah tanpa menyentuh scroll halaman.
  // `scrollIntoView` tidak dipakai karena ia juga menggeser posisi vertikal
  // halaman saat thumbnail berada di luar viewport.
  useEffect(() => {
    const box = stripRef.current;
    const el = thumbRefs.current[safeIndex];
    if (!box || !el) return;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const target = el.offsetLeft - (box.clientWidth - el.clientWidth) / 2;

    box.scrollTo({
      left: Math.max(0, target),
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  }, [safeIndex]);

  const onKeyDown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    // Hanya menangkap panah saat fokus berada di dalam carousel, supaya
    // tombol ini tidak merampas navigasi halaman.
    e.preventDefault();
    goTo(e.key === 'ArrowRight' ? safeIndex + 1 : safeIndex - 1);
  };

  const autoplayOn = autoplay && total > 1 && !reducedMotion;

  const action = (
    <div className="d-flex align-items-center gap-2">
      <Segmented ariaLabel="Pilih sumber berita" value={filter} onChange={setFilter} options={FILTERS} />
      {/* Tombol disembunyikan saat sistem meminta kurangi gerak: putar-otomatis
          memang dimatikan di sana, dan tombol yang tidak bereaksi lebih buruk
          daripada tidak ada tombol. */}
      {total > 1 && !reducedMotion && (
        <button
          type="button"
          className={`po-icon-btn po-autoplay-btn ${autoplayOn ? 'is-on' : ''}`.trim()}
          onClick={toggleAutoplay}
          aria-label={autoplayOn ? 'Jeda putar-otomatis' : 'Mainkan putar-otomatis'}
          aria-pressed={autoplayOn}
          title={autoplayOn ? 'Jeda putar-otomatis' : 'Mainkan putar-otomatis'}
        >
          <i className={`bi ${autoplayOn ? 'bi-pause-fill' : 'bi-play-fill'}`} aria-hidden="true" />
        </button>
      )}
      <button
        type="button"
        className="po-icon-btn"
        onClick={() => load({ force: true })}
        disabled={loading}
        aria-label="Muat ulang berita"
        title="Muat ulang berita"
      >
        <i className={`bi ${loading ? 'bi-arrow-repeat spin' : 'bi-arrow-clockwise'}`} aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <div className="card po-news-card mb-0">
      <div className="card-header">
        <div className="po-card-heading">
          <h4 className="card-title mb-0">Berita Keuangan</h4>
          <p className="po-card-sub mb-0">
            {updatedAt && !loading
              ? `Diperbarui ${updatedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`
              : 'CNBC Indonesia · Detik Finance'}
            {stale && <span className="po-news-stale"> · data tersimpan</span>}
          </p>
        </div>
        <div className="po-card-action">{action}</div>
      </div>

      <div className="card-body">
        {loading && items.length === 0 && <SkeletonCarousel />}

        {!loading && error && (
          <div className="po-news-error" role="alert">
            <i className="bi bi-wifi-off" aria-hidden="true" />
            <div>
              <p className="mb-1 fw-bold">Berita belum bisa dimuat</p>
              <p className="mb-2">{error}</p>
              <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => load({ force: true })}>
                Coba lagi
              </button>
            </div>
          </div>
        )}

        {!error && total === 0 && !loading && (
          <p className="po-text-muted mb-0" style={{ fontSize: '0.8rem' }}>
            Tidak ada artikel dari sumber ini saat ini.
          </p>
        )}

        {active && (
          <div
            className={`po-carousel ${autoplayOn ? 'is-autoplay' : ''}`.trim()}
            role="group"
            aria-roledescription="carousel"
            aria-label="Berita keuangan"
            onKeyDown={onKeyDown}
            /* Berhenti selama fokus KEYBOARD berada di dalam carousel.
               Pengguna yang menavigasi dengan Tab berarti sedang memilih slide
               tertentu; memindahkannya di bawah tangan akan merebut kendali.

               Jeda-saat-hover sengaja TIDAK dipakai: dashboard ini dipakai
               sambil bekerja dengan kursor sering beristirahat di atas kartu,
               dan jeda-hover membuat putar-otomatis hampir tidak pernah
               berjalan. Jeda yang dapat diandalkan ada pada tombol di header. */
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={(e) => {
              // `blur` juga terpicu saat fokus pindah antar-elemen DI DALAM
              // carousel; jangan lanjutkan sampai fokus benar-benar keluar.
              if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
            }}
          >
            <div className="po-stage">
              <a
                className="po-hero"
                href={active.link}
                target="_blank"
                rel="noreferrer noopener"
              >
                <span className="po-hero-media">
                  {active.image ? (
                    <img
                      src={active.image}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        // Gambar pihak ketiga sering mati atau diblokir.
                        // Sembunyikan <img> agar lapisan ikon cadangan tampil,
                        // bukan kotak rusak.
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : null}
                  <span className={`po-hero-fallback is-${active.sourceId}`} aria-hidden="true">
                    <i className={`bi ${sourceIcon(active.sourceId)}`} />
                  </span>
                </span>

                <span className="po-hero-body">
                  <span className="po-hero-title">{active.title}</span>
                  <span className="po-news-meta">
                    <span className={`po-news-source is-${active.sourceId}`}>{active.source}</span>
                    <span aria-hidden="true">·</span>
                    <span>{timeAgo(active.publishedAt)}</span>
                  </span>
                </span>
              </a>

              {/* Pembungkus tombol panah memakai rasio yang sama dengan foto,
                  sehingga tombol selalu berada di tengah gambar berapa pun
                  lebarnya. `pointer-events: none` diteruskan ke tautan di
                  bawahnya supaya klik pada area foto tetap membuka berita;
                  hanya tombolnya sendiri yang menangkap klik. Tombol sengaja
                  TIDAK ditaruh di dalam <a> — tombol di dalam tautan adalah
                  susunan HTML yang tidak sah dan membingungkan pembaca layar. */}
              {total > 1 && (
                <div className="po-stage-navwrap">
                  <button
                    type="button"
                    className="po-stage-nav is-prev"
                    onClick={() => goTo(safeIndex - 1)}
                    aria-label="Berita sebelumnya"
                  >
                    <i className="bi bi-chevron-left" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="po-stage-nav is-next"
                    onClick={() => goTo(safeIndex + 1)}
                    aria-label="Berita berikutnya"
                  >
                    <i className="bi bi-chevron-right" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {total > 1 && (
              <div className="po-strip-wrap">
                <div
                  className="po-thumb-strip"
                  ref={stripRef}
                  role="group"
                  aria-label="Pilih berita"
                >
                  {visible.map((item, i) => {
                    const isActive = i === safeIndex;
                    return (
                      <button
                        key={`${item.sourceId}-${item.link}`}
                        type="button"
                        ref={(node) => {
                          thumbRefs.current[i] = node;
                        }}
                        className={`po-thumb ${isActive ? 'is-active' : ''}`.trim()}
                        onClick={() => goTo(i)}
                        aria-pressed={isActive}
                        aria-label={`${i + 1} dari ${total}: ${item.title}`}
                        title={item.title}
                      >
                        <span className="po-thumb-media">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt=""
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : null}
                          <span className={`po-thumb-fallback is-${item.sourceId}`} aria-hidden="true">
                            <i className={`bi ${sourceIcon(item.sourceId)}`} />
                          </span>
                        </span>
                        <span className="po-thumb-source">{item.sourceId === 'cnbc' ? 'CNBC' : 'Detik'}</span>
                      </button>
                    );
                  })}
                </div>

                <p className="po-carousel-count mb-0">
                  <span className="visually-hidden">Berita </span>
                  {safeIndex + 1} / {total}
                </p>
              </div>
            )}

            {/* Bilah progres: memberi tahu kapan slide berganti, jadi
                pergantian tidak datang mendadak.

                Dianimasikan lewat `animationName` yang di-toggle dari state,
                bukan `animation` statis di CSS. Dengan `animation` statis,
                `animation-play-state: paused` akan MELANJUTKAN dari posisi
                terakhir saat diputar lagi — sementara timer JS memulai ulang
                hitungan 3 detik penuh, sehingga bilah dan gambar tidak lagi
                sejalan. Men-toggle `animationName` ke `none` lalu kembali
                memaksa animasi mulai dari nol, persis seperti timer.
                `key={safeIndex}` melakukan hal yang sama setiap slide berganti. */}
            {total > 1 && (
              <div className="po-autoplay-bar" aria-hidden="true">
                <span
                  key={safeIndex}
                  className="po-autoplay-fill"
                  style={{ animationName: autoplayOn && !paused ? 'poAutoplayFill' : 'none' }}
                />
              </div>
            )}
          </div>
        )}

        {failed.length > 0 && total > 0 && (
          <p className="po-news-footnote mb-0">
            {failed.length === 2
              ? 'Sebagian sumber sedang tidak dapat dihubungi.'
              : `Sumber ${failed[0] === 'cnbc' ? 'CNBC' : 'Detik'} sedang tidak dapat dihubungi.`}
          </p>
        )}
      </div>
    </div>
  );
}
