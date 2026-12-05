import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { mockApiPlugin } from './mock/mockApiPlugin.js';
import { backendGuardPlugin } from './dev/backendGuardPlugin.js';
import { newsPlugin } from './dev/newsPlugin.js';

// Port 5174 dipakai supaya bisa jalan berdampingan dengan app lama (5173).
// Proxy /api diarahkan ke backend Express (bot-po-whatsapp).
//
// MOCK_API=1     -> semua /api/* dilayani fixtures lokal (tanpa token Google).
// BOT_API_TARGET -> alamat backend alternatif, default http://localhost:3000.
//
// Saat mock mati dan backend belum dijalankan, backendGuardPlugin membalas
// 503 dengan pesan jelas alih-alih membiarkan Vite mencetak ECONNREFUSED
// berulang kali.
//
// newsPlugin melayani `/rss/feed` (bukan `/api/`) karena RSS CNBC & Detik
// tidak mengirim header CORS sehingga tidak bisa diambil browser langsung.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const mockEnabled = env.MOCK_API === '1' || env.MOCK_API === 'true';
  const apiTarget = env.BOT_API_TARGET || 'http://localhost:3000';

  return {
    plugins: [
      react(),
      newsPlugin(),
      mockApiPlugin({ enabled: mockEnabled }),
      backendGuardPlugin({ target: apiTarget, enabled: !mockEnabled }),
    ],
    server: {
      port: 5174,
      proxy: mockEnabled
        ? undefined
        : {
            '/api': {
              target: apiTarget,
              changeOrigin: true,
            },
          },
    },
    // `preview` tidak mewarisi `server.proxy`; tanpa blok ini `npm run preview`
    // membalas index.html untuk /api/* sehingga tabel PO tampak kosong.
    preview: {
      port: 4174,
      proxy: mockEnabled
        ? undefined
        : {
            '/api': {
              target: apiTarget,
              changeOrigin: true,
            },
          },
    },
    build: {
      outDir: 'dist',
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            charts: ['recharts'],
          },
        },
      },
    },
  };
});
