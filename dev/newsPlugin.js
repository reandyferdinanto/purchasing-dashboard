/**
 * Proxy feed berita untuk mode dev.
 *
 * CNBC Indonesia dan Detik sama-sama tidak mengirim header
 * `Access-Control-Allow-Origin`, jadi browser tidak bisa mengambil RSS-nya
 * langsung. Middleware ini mengambil feed di sisi server lalu mengubahnya
 * menjadi JSON yang ringkas.
 *
 * Dipasang pada prefix `/rss/` — BUKAN `/api/` — supaya tidak bertabrakan
 * dengan proxy backend Express yang sudah menempati `/api`.
 *
 * Di produksi (nginx melayani `dist/`), endpoint ini tidak ada. Frontend
 * mendeteksinya dan jatuh ke jembatan publik `api.rss2json.com`; lihat
 * `src/services/news.js`. Bila ingin mandiri sepenuhnya, arahkan
 * `location /rss/` di nginx ke proses Node apa pun yang menjalankan modul ini.
 */

const FEEDS = {
  cnbc: {
    label: 'CNBC Indonesia',
    url: 'https://www.cnbcindonesia.com/market/rss',
  },
  detik: {
    label: 'Detik Finance',
    url: 'https://finance.detik.com/rss',
  },
};

const TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 5 * 60 * 1000;

const cache = new Map();

/** Buang tag HTML dan rapikan spasi. */
function stripHtml(value) {
  return String(value || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#8217;|&rsquo;/g, '’')
    .replace(/&#8216;|&lsquo;/g, '‘')
    .replace(/&#8220;|&ldquo;/g, '“')
    .replace(/&#8221;|&rdquo;/g, '”')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#8212;|&mdash;/g, '—')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickTag(block, tag) {
  const cdata = new RegExp(`<${tag}[^>]*>\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>\\s*</${tag}>`, 'i');
  const plain = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i');
  const m = cdata.exec(block) || plain.exec(block);
  return m ? m[1].trim() : '';
}

function pickAttr(block, tag, attr) {
  const re = new RegExp(`<${tag}[^>]*\\b${attr}=["']([^"']+)["'][^>]*>`, 'i');
  const m = re.exec(block);
  return m ? m[1] : '';
}

/** Ambil URL gambar pertama di dalam sebuah blok (description/enclosure). */
function firstImage(raw) {
  const inDescription = /<img[^>]+src=["']([^"']+)["']/i.exec(raw);
  if (inDescription) return decodeEntities(inDescription[1]);
  const media = /<media:content[^>]+url=["']([^"']+)["']/i.exec(raw);
  if (media) return decodeEntities(media[1]);
  return '';
}

function decodeEntities(value) {
  return String(value || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x2F;/g, '/')
    .trim();
}

/**
 * Parser RSS minimal.
 * Feed yang dipakai hanya RSS 2.0 biasa; tidak perlu XML parser penuh dan
 * menambah dependensi hanya untuk ini akan memperberat build.
 */
export function parseRss(xml, meta = {}) {
  const items = [];
  const itemRe = /<item>([\s\S]*?)<\/item>/gi;
  let match;

  while ((match = itemRe.exec(xml)) !== null) {
    const block = match[1];
    const title = stripHtml(pickTag(block, 'title'));
    const link = pickTag(block, 'link') || pickTag(block, 'guid');
    if (!title || !link) continue;

    const description = pickTag(block, 'description');
    const enclosure = pickAttr(block, 'enclosure', 'url');
    const pubDate = pickTag(block, 'pubDate');

    items.push({
      title,
      link: decodeEntities(link),
      summary: stripHtml(description),
      image: enclosure ? decodeEntities(enclosure) : firstImage(description),
      publishedAt: pubDate ? new Date(pubDate).toISOString() : null,
      source: meta.label || '',
      sourceId: meta.id || '',
    });
  }

  return items;
}

async function loadFeed(id) {
  const feed = FEEDS[id];
  if (!feed) return null;

  const cached = cache.get(id);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.items;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(feed.url, {
      signal: controller.signal,
      headers: {
        // Beberapa CDN berita menolak permintaan tanpa user-agent wajar.
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
        accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
      },
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    const items = parseRss(xml, { id, label: feed.label });

    cache.set(id, { at: Date.now(), items });
    return items;
  } catch (err) {
    // Sajikan cache lama bila ada, supaya gangguan sesaat di sisi penerbit
    // tidak mengosongkan kartu berita.
    if (cached) return cached.items;
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Middleware tunggal untuk dev (`configureServer`) dan preview
 * (`configurePreviewServer`). Tanpa cabang preview, `npm run preview` akan
 * jatuh ke rss2json untuk setiap muat halaman — jalur yang punya kuota.
 */
function createMiddleware(logger) {
  let lastWarnAt = 0;

  return async function newsMiddleware(req, res, next) {
    const url = req.url || '';
    if (!url.startsWith('/rss/feed')) return next();

    const parsed = new URL(url, 'http://localhost');
    const id = parsed.searchParams.get('source') || 'cnbc';

    if (!FEEDS[id]) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ success: false, error: `Sumber "${id}" tidak dikenal.` }));
      return undefined;
    }

    try {
      const items = await loadFeed(id);

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(
        JSON.stringify({
          success: true,
          source: id,
          label: FEEDS[id].label,
          items: items.slice(0, 12),
        })
      );
    } catch (err) {
      if (Date.now() - lastWarnAt > 60000) {
        lastWarnAt = Date.now();
        logger.warn(`[news] gagal mengambil feed ${FEEDS[id].label}: ${err.message}`);
      }

      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          success: false,
          error: `Feed ${FEEDS[id].label} tidak dapat diambil.`,
        })
      );
    }

    return undefined;
  };
}

export function newsPlugin() {
  const logger = { warn: () => {} };

  return {
    name: 'bot-po-news-proxy',

    configureServer(server) {
      logger.warn = (msg) => server.config.logger.warn(msg);
      server.middlewares.use(createMiddleware(logger));
    },

    configurePreviewServer(server) {
      logger.warn = (msg) => server.config.logger.warn(msg);
      server.middlewares.use(createMiddleware(logger));
    },
  };
}

export { FEEDS as NEWS_FEEDS, parseRss as parseRssFeed };
