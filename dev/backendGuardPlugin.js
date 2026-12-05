import net from 'node:net';

/**
 * Penjaga mode dev saat backend Express belum dijalankan.
 *
 * Tanpa ini, Vite mem-proxy `/api/*` ke `localhost:3000`, gagal dengan
 * ECONNREFUSED, lalu mencetak stack trace panjang untuk SETIAP permintaan —
 * konsol penuh dan penyebabnya tidak kelihatan.
 *
 * Middleware ini dipasang SEBELUM proxy internal Vite (plugin `configureServer`
 * berjalan lebih dulu), jadi ia bisa memeriksa ketersediaan backend dan
 * membalas JSON 503 yang menjelaskan masalahnya, bukan melempar error proxy.
 *
 * Hasil pemeriksaan di-cache sangat singkat supaya tidak ada probe TCP baru
 * di setiap permintaan, dan tetap cepat pulih begitu backend dihidupkan.
 */

const PROBE_TIMEOUT_MS = 600;
const UP_TTL_MS = 2000;
const DOWN_TTL_MS = 3000;
const WARN_INTERVAL_MS = 60000;

function parseTarget(target) {
  try {
    const url = new URL(target);
    const port = Number(url.port || (url.protocol === 'https:' ? 443 : 80));
    return { host: url.hostname, port };
  } catch {
    return null;
  }
}

/** Cek apakah ada yang mendengarkan di host:port (bukan HTTP request). */
function probe(host, port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    let settled = false;

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };

    socket.setTimeout(PROBE_TIMEOUT_MS);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

function sendJson(res, status, body) {
  if (res.writableEnded || res.headersSent) return;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export function backendGuardPlugin({ target = 'http://localhost:3000', enabled = true } = {}) {
  const address = parseTarget(target);
  let cache = { ok: true, at: 0 };
  let lastWarnAt = 0;

  async function isReachable() {
    if (!address) return true;
    const ttl = cache.ok ? UP_TTL_MS : DOWN_TTL_MS;
    if (Date.now() - cache.at < ttl) return cache.ok;

    const ok = await probe(address.host, address.port);
    cache = { ok, at: Date.now() };
    return ok;
  }

  const offlineBody = {
    success: false,
    code: 'BACKEND_OFFLINE',
    error:
      `Backend ${target} tidak berjalan. Jalankan server bot (npm run dev atau ` +
      `pm2 start bot-po) atau aktifkan mode mock dengan MOCK_API=1.`,
  };

  /** Middleware sama untuk `dev` dan `preview`. */
  function createGuardMiddleware(logger) {
    return async (req, res, next) => {
      const url = req.url || '';
      if (!url.startsWith('/api/')) return next();

      try {
        if (await isReachable()) return next();
      } catch {
        return next();
      }

      if (Date.now() - lastWarnAt > WARN_INTERVAL_MS) {
        lastWarnAt = Date.now();
        logger.warn(
          `[api] backend ${target} tidak berjalan — /api/* dibalas 503. ` +
            `Hidupkan backend, atau jalankan ulang dev dengan MOCK_API=1.`
        );
      }

      sendJson(res, 503, offlineBody);
      return undefined;
    };
  }

  return {
    name: 'bot-po-backend-guard',
    apply: 'serve',

    configureServer(server) {
      if (!enabled) return;

      server.middlewares.use(createGuardMiddleware(server.config.logger));

      // Cek sekali di awal supaya pengguna langsung tahu kondisi backend.
      void isReachable().then((ok) => {
        const logger = server.config.logger;
        if (ok) {
          logger.info(`\n  \x1b[32m[api] backend ${target} terhubung — /api/* di-proxy ke sana\x1b[0m`);
        } else {
          logger.info(
            `\n  \x1b[33m[api] backend ${target} belum berjalan.\x1b[0m ` +
              `UI tetap terbuka; data akan tampil setelah backend hidup ` +
              `atau dengan MOCK_API=1.`
          );
        }
      });
    },

    configurePreviewServer(server) {
      if (!enabled) return;
      server.middlewares.use(createGuardMiddleware(server.config.logger));
    },
  };
}
