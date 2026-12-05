import axios from 'axios';

/**
 * Berita keuangan dari CNBC Indonesia dan Detik Finance.
 *
 * Kenapa ada dua jalur:
 *
 * 1. `/rss/feed?source=…` — proxy milik dev server (`dev/newsPlugin.js`).
 *    Cepat, tanpa pihak ketiga, dan di-cache 5 menit. Hanya tersedia saat
 *    `npm run dev`.
 * 2. `api.rss2json.com` — jembatan publik yang mengirim header CORS.
 *    Dipakai otomatis ketika jalur pertama tidak ada (build produksi) atau
 *    sedang gagal. Ini layanan gratis dengan kuota; hasilnya di-cache 10
 *    menit di sisi browser agar kuota tidak cepat habis.
 *
 * Keduanya menghasilkan bentuk data yang sama, sehingga komponen tidak perlu
 * tahu jalur mana yang dipakai.
 */

const RSS2JSON = 'https://api.rss2json.com/v1/api.json';

const SOURCES = {
  cnbc: {
    id: 'cnbc',
    label: 'CNBC Indonesia',
    url: 'https://www.cnbcindonesia.com/market/rss',
  },
  detik: {
    id: 'detik',
    label: 'Detik Finance',
    url: 'https://finance.detik.com/rss',
  },
};

const CLIENT_TTL_MS = 10 * 60 * 1000;
const cache = new Map();

function readCache(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CLIENT_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.items;
}

/** Buang tag HTML dan rapikan spasi ganda. */
function stripHtml(value) {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstImage(raw) {
  const m = /<img[^>]+src=["']([^"']+)["']/i.exec(String(raw || ''));
  return m ? m[1] : '';
}

/** Bentuk seragam untuk kedua jalur. */
function normalize(item, source) {
  return {
    title: stripHtml(item.title),
    link: item.link,
    summary: stripHtml(item.summary || item.description),
    image: item.image || item.thumbnail || item.enclosure?.link || '',
    publishedAt: item.publishedAt || item.pubDate || null,
    source: source.label,
    sourceId: source.id,
  };
}

/** Jalur 1: proxy dev. Melempar error bila endpoint tidak tersedia. */
async function viaDevProxy(source) {
  const res = await axios.get('/rss/feed', {
    params: { source: source.id },
    timeout: 12000,
  });

  if (!res.data?.success || !Array.isArray(res.data.items)) {
    throw new Error('Proxy berita mengembalikan data kosong.');
  }

  return res.data.items.map((item) => normalize(item, source));
}

/** Jalur 2: jembatan publik. Dipakai untuk build produksi. */
async function viaRss2Json(source) {
  const res = await axios.get(RSS2JSON, {
    params: { rss_url: source.url, count: 12 },
    timeout: 15000,
  });

  if (res.data?.status !== 'ok' || !Array.isArray(res.data.items)) {
    throw new Error(res.data?.message || 'Feed tidak dapat dibaca.');
  }

  return res.data.items.map((item) =>
    normalize(
      {
        title: item.title,
        link: item.link,
        summary: item.description || item.content,
        image: item.thumbnail || item.enclosure?.link || firstImage(item.description),
        pubDate: item.pubDate,
      },
      source
    )
  );
}

/**
 * Ambil berita satu sumber.
 * @param {'cnbc'|'detik'} sourceId
 * @param {{ force?: boolean }} [options] `force` melewati cache browser
 */
export async function getNews(sourceId, { force = false } = {}) {
  const source = SOURCES[sourceId];
  if (!source) throw new Error(`Sumber berita "${sourceId}" tidak dikenal.`);

  if (!force) {
    const cached = readCache(sourceId);
    if (cached) return { items: cached, source: source.label, cached: true };
  }

  const errors = [];

  try {
    const items = await viaDevProxy(source);
    cache.set(sourceId, { at: Date.now(), items });
    return { items, source: source.label, cached: false };
  } catch (err) {
    errors.push(err);
  }

  try {
    const items = await viaRss2Json(source);
    cache.set(sourceId, { at: Date.now(), items });
    return { items, source: source.label, cached: false };
  } catch (err) {
    errors.push(err);
  }

  // Cache lama lebih baik daripada kartu kosong saat penerbit sedang down.
  const stale = cache.get(sourceId);
  if (stale) return { items: stale.items, source: source.label, cached: true, stale: true };

  const last = errors[errors.length - 1];
  throw new Error(last?.message || 'Berita tidak dapat dimuat.');
}

/** Gabungan beberapa sumber, terbaru lebih dulu. */
export async function getNewsFeed(sourceIds = ['cnbc', 'detik'], { force = false } = {}) {
  const results = await Promise.allSettled(sourceIds.map((id) => getNews(id, { force })));

  const items = [];
  const failed = [];

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      items.push(...result.value.items);
    } else {
      failed.push(sourceIds[index]);
    }
  });

  items.sort((a, b) => {
    const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
    const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
    return tb - ta;
  });

  return {
    items,
    failed,
    label: sourceIds.map((id) => SOURCES[id]?.label).filter(Boolean).join(' · '),
  };
}

export const NEWS_SOURCES = SOURCES;
