import { fixtures } from './fixtures.js';

/**
 * Mock API untuk pengembangan frontend tanpa backend Google.
 *
 * Diaktifkan lewat `MOCK_API=1` (file `.env` atau variabel lingkungan):
 *   PowerShell:  $env:MOCK_API=1; npm run dev
 * Middleware dipasang sebelum proxy Vite, jadi `/api/*` dilayani di sini
 * dan tidak pernah diteruskan ke Express.
 *
 * Flag `enabled` dikirim eksplisit dari `vite.config.js` supaya perilaku
 * plugin tidak bergantung pada urutan Vite memuat file `.env`.
 */

function json(res, body, status = 200) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function delay(res, body, ms = 180, status = 200) {
  setTimeout(() => json(res, body, status), ms);
}

/** Parse query string dari URL relatif. */
function query(url) {
  const idx = url.indexOf('?');
  return new URLSearchParams(idx >= 0 ? url.slice(idx + 1) : '');
}

/** Baca body JSON dari request Node mentah. */
function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : null);
      } catch {
        resolve(null);
      }
    });
    req.on('error', () => resolve(null));
  });
}

function filterRows(rows, params) {
  let out = rows;
  const status = params.get('status');
  const search = (params.get('search') || '').toLowerCase().trim();

  if (status && status !== 'ALL') {
    out = out.filter((r) => r.status.toLowerCase().startsWith(status.slice(0, 4).toLowerCase()));
  }

  if (search) {
    out = out.filter(
      (r) =>
        r.noPo.toLowerCase().includes(search) ||
        r.supplier.toLowerCase().includes(search) ||
        r.kode.toLowerCase().includes(search) ||
        r.nama.toLowerCase().includes(search) ||
        (r.grpo || '').toLowerCase().includes(search)
    );
  }

  return out;
}

function detailFor(noPo) {
  const items = fixtures.rows.filter((r) => r.noPo === noPo);
  if (items.length === 0) return null;
  const first = items[0];
  return {
    noPo: first.noPo,
    supplier: first.supplier,
    date: first.date,
    status: first.status,
    quotation: first.quotation,
    ttd: first.ttd,
    em: first.em,
    doNum: first.doNum,
    fktInv: first.fktInv,
    grpo: first.grpo,
    lastGrpoDate: first.lastGrpoDate,
    tglBayar: first.tglBayar,
    noInvoice: first.noInvoice,
    tglInvoice: first.tglInvoice,
    ket: first.ket,
    grandTotal: items.reduce((acc, it) => acc + Number(it.total || 0), 0),
    items,
  };
}

/** Sampel hasil OCR: satu PO baru + satu surat jalan GRPO. */
const OCR_DOCUMENTS = [
  {
    id: 'doc-po-1',
    filename: 'PO-2600120.pdf',
    fileType: 'pdf',
    pageRange: 'hal. 1',
    status: 'parsed',
    selected: true,
    source: 'router9_ai_vision',
    tipeDokumen: 'PURCHASE_ORDER',
    noPo: '2600120',
    supplier: 'PT Mitra Teknik Sejahtera',
    date: '02/12/2026',
    quotation: 'QT-2026-0175',
    items: [
      { kode: 'RM00355', nama: 'Hex Nipples 1/2 inch Stainless 304', qty: 120, uom: 'PCS', harga: 27500, diskon: 0, ppn: 363000, matchedMaster: { kode: 'RM00355' } },
      { kode: 'RM00356', nama: 'Elbow 90 Derajat 1/2 inch Kuningan', qty: 80, uom: 'PCS', harga: 31000, diskon: 0, ppn: 272800, matchedMaster: { kode: 'RM00356' } },
      { kode: 'RM00999', nama: 'Reducer 1 x 3/4 inch', qty: 40, uom: 'PCS', harga: 45500, diskon: 0, ppn: 200200, matchedMaster: null },
    ],
    totals: { subtotal: 7660000, ppn: 842600, grandTotal: 8502600 },
  },
  {
    id: 'doc-grpo-1',
    filename: 'surat-jalan-880451.jpg',
    fileType: 'image',
    status: 'parsed',
    selected: true,
    source: 'tesseract_fallback',
    tipeDokumen: 'PURCHASE_DELIVERY_NOTE_GRPO',
    noPo: '2600108',
    supplier: 'PT Global Parts Indonesia',
    noGrpo: 'GR-880477',
    lastGrpoDate: '02/12/2026',
    tglInvoice: '03/12/2026',
    noInvoice: 'INV/GPI/2026/1203',
    tglBayar: '',
    ket: 'Diterima lengkap',
    receivedBy: 'Bagus',
    remarks: 'Barang sesuai PO',
    poFound: true,
    existingPo: {
      noPo: '2600108',
      supplier: 'PT Global Parts Indonesia',
      date: '02/06/2026',
      status: 'Open',
      grandTotal: 8066000,
    },
    items: [],
  },
  {
    id: 'doc-unknown-1',
    filename: 'foto-buram.png',
    fileType: 'image',
    status: 'error',
    selected: false,
    source: null,
    tipeDokumen: 'UNKNOWN',
    errorMessage: 'Teks tidak terbaca (kualitas gambar terlalu rendah)',
    items: [],
  },
];

/**
 * Sampel hasil konverter universal: campuran teks + tabel, bukan PO.
 * Satu struk bensin (teks rapat + tabel kecil), satu invoice (kop panjang
 * + tabel banyak kolom + total), dan satu dokumen tak terbaca.
 */
const CONVERTED_DOCUMENTS = [
  {
    filename: 'struk-spbu-5460101.jpg',
    title: 'Struk SPBU 54.601.01',
    source: 'vision',
    pages: 1,
    isEmpty: false,
    blocks: [
      {
        type: 'text',
        lines: [
          'SPBU 54.601.01',
          'Jl. Raya Darmo 118, Surabaya',
          'SURAT TANDA TERIMA PEMBELIAN BBM',
        ],
      },
      {
        type: 'table',
        headers: ['No', 'Jenis BBM', 'Volume (L)', 'Harga/L', 'Jumlah'],
        rows: [
          ['1', 'Pertalite', '32.50', '10000', '325000'],
          ['2', 'Total', '32.50', '', '325000'],
          ['3', 'PPN 11%', '', '', '35750'],
          ['4', 'Grand Total', '', '', '360750'],
        ],
      },
      {
        type: 'text',
        lines: ['Metode bayar: Kartu BBM Pertamina', 'Tanggal: 04/12/2026 08:42', 'Terima kasih.'],
      },
    ],
  },
  {
    filename: 'invoice-BL-2026-1184.pdf',
    title: 'INVOICE BL/2026/1184',
    source: 'pdf_text',
    pages: 2,
    isEmpty: false,
    blocks: [
      {
        type: 'text',
        lines: [
          'PT BUANA LOGAM PERKASA',
          'Kawasan Industri Rungkut Blok C-12, Surabaya',
          'NPWP: 01.234.567.8-609.000',
        ],
      },
      {
        type: 'text',
        lines: ['Kepada: PT Mitra Teknik Sejahtera', 'No. PO: 2600120', 'Tgl Invoice: 03/12/2026'],
      },
      {
        type: 'table',
        headers: ['Kode', 'Uraian', 'Qty', 'Satuan', 'Harga', 'Diskon', 'Jumlah'],
        rows: [
          ['RM00355', 'Hex Nipples 1/2 inch Stainless 304', '120', 'PCS', '27500', '0', '3300000'],
          ['RM00356', 'Elbow 90 Derajat 1/2 inch Kuningan', '80', 'PCS', '31000', '0', '2480000'],
          ['RM00999', 'Reducer 1 x 3/4 inch', '40', 'PCS', '45500', '0', '1820000'],
        ],
      },
      {
        type: 'table',
        headers: ['Keterangan', 'Jumlah'],
        rows: [
          ['Subtotal', '7600000'],
          ['PPN 11%', '836000'],
          ['Grand Total', '8436000'],
        ],
      },
      {
        type: 'text',
        lines: [
          'Pembayaran paling lambat 30 hari setelah tanggal invoice.',
          'Hormat kami, Divisi Keuangan',
        ],
      },
    ],
  },
  {
    filename: 'foto-buram.png',
    title: 'foto-buram.png',
    source: 'error',
    pages: 0,
    isEmpty: true,
    error: 'Tidak ada teks yang bisa dibaca dari gambar ini.',
    blocks: [],
  },
];

export function mockApiPlugin({ enabled = false } = {}) {
  /**
   * Akun tiruan untuk mode MOCK_API.
   *
   * Disimpan di memori modul supaya menambah/mengganti akun terasa nyata
   * selama sesi dev berjalan, tetapi kembali ke kondisi awal setiap server
   * dijalankan ulang. Tidak ada hash password di sini — ini fixture, bukan
   * penyimpanan kredensial.
   */
  const mockUsers = [
    {
      id: 'u-admin',
      username: 'admin',
      password: 'admin',
      name: 'Administrator',
      role: 'admin',
      createdAt: '2026-01-05T02:00:00.000Z',
      updatedAt: '2026-01-05T02:00:00.000Z',
      lastLoginAt: null,
    },
  ];

  const mockSessions = new Map();

  function publicUser(u) {
    const { password, ...rest } = u;
    return rest;
  }

  function issueMockToken(user) {
    const token = `mock.${user.id}.${Date.now().toString(36)}`;
    mockSessions.set(token, user.id);
    return token;
  }

  function userFromRequest(req) {
    const header = req.headers?.authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(String(header).trim());
    if (!match) return null;
    const id = mockSessions.get(match[1]);
    return mockUsers.find((u) => u.id === id) || null;
  }

  /** Middleware dipakai bersama oleh `dev` dan `preview`. */
  function createMiddleware() {
    return async (req, res, next) => {
      const url = req.url || '';
      if (!url.startsWith('/api/')) return next();

      const path = url.split('?')[0];
      const params = query(url);
      const method = (req.method || 'GET').toUpperCase();

      // --- Autentikasi ---
      if (method === 'POST' && path === '/api/auth/login') {
        const body = await readBody(req);
        const username = String(body?.username || '').trim().toLowerCase();
        const password = String(body?.password || '');
        const user = mockUsers.find((u) => u.username === username && u.password === password);

        if (!user) {
          // `delay(res, body, ms)` argumen ketiga adalah MILIDETIK, bukan
          // status. Tanpa `json()` di sini, login gagal akan dibalas 200 dan
          // UI menampilkan "Server tidak mengirim token login" alih-alih
          // "Username atau password salah".
          return json(res, { success: false, error: 'Username atau password salah.' }, 401);
        }

        user.lastLoginAt = new Date().toISOString();
        return delay(res, {
          success: true,
          token: issueMockToken(user),
          expiresAt: new Date(Date.now() + 12 * 3600 * 1000).toISOString(),
          user: publicUser(user),
        });
      }

      if (method === 'POST' && path === '/api/auth/logout') {
        return delay(res, { success: true, message: 'Berhasil keluar.' }, 80);
      }

      if (path.startsWith('/api/auth/')) {
        const me = userFromRequest(req);
        if (!me) return delay(res, { success: false, error: 'Sesi berakhir. Silakan masuk kembali.' }, 120, 401);

        if (method === 'GET' && path === '/api/auth/me') {
          return delay(res, { success: true, user: publicUser(me) });
        }

        if (method === 'GET' && path === '/api/auth/users') {
          return delay(res, { success: true, users: mockUsers.map(publicUser) });
        }

        if (method === 'POST' && path === '/api/auth/users') {
          const body = await readBody(req);
          const username = String(body?.username || '').trim().toLowerCase();
          if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
            return json(res, { success: false, error: 'Username 3–32 karakter, hanya huruf kecil, angka, titik, garis bawah, atau strip.' }, 400);
          }
          if (mockUsers.some((u) => u.username === username)) {
            return json(res, { success: false, error: 'Username sudah dipakai.' }, 409);
          }
          if (String(body?.password || '').length < 5) {
            return json(res, { success: false, error: 'Password minimal 5 karakter.' }, 400);
          }
          const now = new Date().toISOString();
          const created = {
            id: `u-${Date.now().toString(36)}`,
            username,
            password: String(body.password),
            name: String(body.name || '').trim() || username,
            role: body.role === 'viewer' ? 'viewer' : 'admin',
            createdAt: now,
            updatedAt: now,
            lastLoginAt: null,
          };
          mockUsers.push(created);
          return delay(res, { success: true, user: publicUser(created) }, 220, 201);
        }

        const userMatch = path.match(/^\/api\/auth\/users\/([^/]+)$/);
        if (userMatch) {
          const target = mockUsers.find((u) => u.id === decodeURIComponent(userMatch[1]));
          if (!target) return json(res, { success: false, error: 'Pengguna tidak ditemukan.' }, 404);

          if (method === 'PATCH') {
            const body = await readBody(req);
            if (body?.password) {
              if (String(body.password).length < 5) {
                return json(res, { success: false, error: 'Password minimal 5 karakter.' }, 400);
              }
              target.password = String(body.password);
            }
            if (typeof body?.name === 'string') target.name = body.name.trim() || target.username;
            if (body?.role === 'admin' || body?.role === 'viewer') target.role = body.role;
            target.updatedAt = new Date().toISOString();
            return delay(res, { success: true, user: publicUser(target) }, 220);
          }

          if (method === 'DELETE') {
            if (target.id === me.id) {
              return json(res, { success: false, error: 'Tidak bisa menghapus akun yang sedang dipakai.' }, 400);
            }
            if (mockUsers.length <= 1) {
              return json(res, { success: false, error: 'Minimal satu akun harus tetap ada.' }, 400);
            }
            const idx = mockUsers.indexOf(target);
            mockUsers.splice(idx, 1);
            return delay(res, { success: true, id: target.id }, 200);
          }
        }

        if (method === 'POST' && path === '/api/auth/change-password') {
          const body = await readBody(req);
          if (String(body?.currentPassword || '') !== me.password) {
            return json(res, { success: false, error: 'Password saat ini salah.' }, 400);
          }
          if (String(body?.newPassword || '').length < 5) {
            return json(res, { success: false, error: 'Password minimal 5 karakter.' }, 400);
          }
          if (body.currentPassword === body.newPassword) {
            return json(res, { success: false, error: 'Password baru harus berbeda dari password lama.' }, 400);
          }
          me.password = String(body.newPassword);
          me.updatedAt = new Date().toISOString();
          return delay(res, {
            success: true,
            user: publicUser(me),
            token: issueMockToken(me),
            expiresAt: new Date(Date.now() + 12 * 3600 * 1000).toISOString(),
          }, 260);
        }
      }

      // --- Statistik ---
      if (method === 'GET' && path === '/api/stats') {
        return delay(res, { success: true, stats: fixtures.stats });
      }

      // --- Daftar PO ---
      if (method === 'GET' && path === '/api/pos') {
        const rows = filterRows(fixtures.rows, params);
        const seen = new Set();
        const pos = rows.filter((r) => {
          if (seen.has(r.noPo)) return false;
          seen.add(r.noPo);
          return true;
        });
        return delay(res, {
          success: true,
          stats: fixtures.stats,
          rows,
          pos,
          totalCount: rows.length,
        });
      }

      // --- Simpan PO baru ---
      if (method === 'POST' && path === '/api/pos') {
        const body = await readBody(req);
        const noPo = body?.noPo || body?.header?.noPo || '(tanpa nomor)';
        const items = Array.isArray(body?.items) ? body.items.length : 0;
        return delay(res, {
          success: true,
          message: `PO ${noPo} tersimpan (mock) · ${items} item`,
          noPo,
        });
      }

      // --- Detail PO ---
      // Backend mendaftarkan handler DELETE sebagai `/api/pos/:noPo` di
      // dalam router yang sudah di-mount pada `/api`, jadi URL hidupnya
      // `/api/api/pos/:noPo`. Mock meniru kedua bentuk agar perbedaan ini
      // tidak mengejutkan saat pindah ke backend asli.
      const detailMatch =
        path.match(/^\/api\/pos\/([^/]+)$/) || path.match(/^\/api\/api\/pos\/([^/]+)$/);
      if (detailMatch) {
        const noPo = decodeURIComponent(detailMatch[1]);

        if (method === 'GET') {
          const po = detailFor(noPo);
          if (!po) return json(res, { success: false, error: `PO ${noPo} tidak ditemukan` }, 404);
          return delay(res, { success: true, po });
        }

        if (method === 'PATCH') {
          return delay(res, { success: true, message: `PO ${noPo} diperbarui (mock)`, noPo });
        }

        if (method === 'DELETE') {
          return delay(res, { success: true, message: `PO ${noPo} dibatalkan (mock)`, noPo });
        }
      }

      // --- Materi master ---
      if (method === 'GET' && path === '/api/materials') {
        const q = (params.get('q') || '').toLowerCase();
        const items = fixtures.materials
          .filter((m) => !q || m.kode.toLowerCase().includes(q) || m.nama.toLowerCase().includes(q))
          .slice(0, Number(params.get('limit') || 10));
        return delay(res, { success: true, total: fixtures.materials.length, page: 1, limit: 10, items });
      }

      // --- Kurs ---
      if (method === 'GET' && path === '/api/kurs/usd') {
        return delay(res, { success: true, data: fixtures.kurs, history: fixtures.kursHistory });
      }

      if (method === 'POST' && path === '/api/kurs/usd/refresh') {
        return delay(
          res,
          {
            success: true,
            message: 'Kurs USD berhasil diperbarui dari Ortax (mock)',
            data: fixtures.kurs,
            history: fixtures.kursHistory,
          },
          420
        );
      }

      // --- Sinkronisasi ---
      if (method === 'POST' && path === '/api/sync') {
        return delay(res, { success: true, message: 'Sinkronisasi selesai (mock)' }, 700);
      }

      // --- Dokumen PO ---
      const docMatch = path.match(/^\/api\/documents\/po\/([^/]+)$/);
      if (method === 'GET' && docMatch) {
        const noPo = decodeURIComponent(docMatch[1]);
        return delay(res, {
          success: true,
          noPo,
          total: 2,
          documents: [
            {
              id: 'd1',
              file_name: `PO-${noPo}.pdf`,
              mime_type: 'application/pdf',
              drive_url: 'https://drive.google.com/',
              doc_type: 'PO',
            },
            {
              id: 'd2',
              file_name: `DO-${noPo}.jpg`,
              mime_type: 'image/jpeg',
              drive_url: 'https://drive.google.com/',
              doc_type: 'DO',
            },
          ],
        });
      }

      // --- OCR ---
      if (method === 'POST' && path === '/api/ocr/parse') {
        return delay(
          res,
          {
            success: true,
            totalFiles: 3,
            totalPOsParsed: 2,
            documents: OCR_DOCUMENTS,
          },
          1200
        );
      }

      if (method === 'POST' && path === '/api/ocr/batch-commit') {
        const body = await readBody(req);
        const pos = body?.pos || [];
        return json(res, {
          success: true,
          message: `${pos.length} dokumen disimpan (mock)`,
          results: pos.map((p) => ({ id: p.id, success: true, noPo: p.noPo })),
        });
      }

      // --- Konverter universal ---
      if (method === 'POST' && path === '/api/convert/parse') {
        const readable = CONVERTED_DOCUMENTS.filter((d) => !d.isEmpty);
        return delay(
          res,
          {
            success: true,
            totalFiles: CONVERTED_DOCUMENTS.length,
            totalReadable: readable.length,
            documents: CONVERTED_DOCUMENTS,
          },
          1400
        );
      }

      // Mock tidak membangkitkan berkas biner sungguhan: UI hanya perlu tahu
      // kontraknya jalan, jadi balasan berupa teks kecil dengan header yang
      // sama seperti backend asli.
      if (method === 'POST' && path === '/api/convert/export') {
        const body = await readBody(req);
        const target = body?.target === 'word' ? 'word' : 'excel';
        const ext = target === 'word' ? 'docx' : 'xlsx';
        const filename = `konversi_mock.${ext}`;
        res.statusCode = 200;
        res.setHeader(
          'Content-Type',
          target === 'word'
            ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.end(Buffer.from(`Mock ${ext} — aktifkan MOCK_API=0 untuk berkas asli.`));
        return undefined;
      }

      // Endpoint lain: jangan di-proxy, beri 404 supaya jelas saat dev.
      return json(res, { success: false, error: `Mock belum menangani ${method} ${path}` }, 404);
    };
  }

  return {
    name: 'bot-po-mock-api',

    configureServer(server) {
      if (!enabled) return;
      server.config.logger.info('\n  \x1b[33m[mock] API lokal aktif — /api/* dilayani dari mock/fixtures.js\x1b[0m');
      server.middlewares.use(createMiddleware());
    },

    configurePreviewServer(server) {
      if (!enabled) return;
      server.config.logger.info('\n  \x1b[33m[mock] API lokal aktif — /api/* dilayani dari mock/fixtures.js\x1b[0m');
      server.middlewares.use(createMiddleware());
    },
  };
}
