import axios from 'axios';

/**
 * Klien API bot PO.
 *
 * Cakupan sengaja hanya PO (sesuai lingkup aplikasi): dashboard, sheet
 * PO 2026, dan OCR. Endpoint modul lama (kasbon, kas kecil, warehouse,
 * supplier, material, Google Drive settings) tidak dipakai lagi di UI ini.
 *
 * Semua path relatif terhadap `/api`; Vite mem-proxy `/api` ke backend
 * (`BOT_API_TARGET`) saat dev, dan Nginx mem-proxy-nya saat produksi.
 */
const api = axios.create({
  baseURL: '/api',
  timeout: 60000,
});

/**
 * Token login dikirim lewat header ini pada setiap permintaan.
 *
 * Disimpan di variabel modul, bukan dibaca dari localStorage per request:
 * satu sumber kebenaran, dan `AuthContext` yang memanggil `setAuthToken`
 * ketika sesi berubah. `null` berarti belum login (atau sudah keluar).
 */
let authToken = null;

export function setAuthToken(token) {
  authToken = token || null;
}

api.interceptors.request.use((config) => {
  if (authToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

/**
 * Terjemahkan galat HTTP menjadi kalimat yang bisa dibaca pengguna.
 *
 * Tiga kasus yang paling sering terjadi saat dev:
 * - backend mati        -> Vite membalas 503 `BACKEND_OFFLINE`
 * - token Google belum  -> backend membalas 401
 * - endpoint belum ada  -> 404
 * Tanpa ini, UI hanya menampilkan "Request failed with status code 503".
 */
function describeError(error) {
  const status = error?.response?.status;
  const payload = error?.response?.data;

  if (payload?.error && typeof payload.error === 'string') {
    return payload.error;
  }

  if (status === 503) {
    return 'Backend belum berjalan. Jalankan server bot atau aktifkan mode mock (MOCK_API=1).';
  }
  if (status === 401 || status === 403) {
    return 'Backend menolak permintaan: otorisasi Google Sheets belum siap (token tidak valid).';
  }
  if (status === 404) {
    return 'Endpoint tidak ditemukan di backend.';
  }
  if (status >= 500) {
    return `Backend gagal memproses permintaan (HTTP ${status}).`;
  }
  if (error?.code === 'ECONNABORTED') {
    return 'Permintaan melewati batas waktu. Coba lagi.';
  }
  if (error?.code === 'ERR_NETWORK') {
    return 'Tidak dapat menghubungi backend. Pastikan server bot berjalan.';
  }
  return error?.message || 'Terjadi kesalahan saat menghubungi backend.';
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    error.friendlyMessage = describeError(error);

    // Sesi login ditolak server → beri tahu AuthContext supaya layar kembali
    // ke halaman login. Hanya untuk endpoint /auth: backend juga membalas 401
    // ketika token Google Sheets belum siap pada /pos, dan itu BUKAN alasan
    // mengeluarkan pengguna dari dashboard.
    const url = error?.config?.url || '';
    if (error?.response?.status === 401 && url.includes('/auth/') && !url.includes('/auth/login')) {
      window.dispatchEvent(new Event('botpo:unauthorized'));
    }

    return Promise.reject(error);
  }
);

/** Pesan galat siap tampil untuk pengguna. */
export function errorText(error, fallback = 'Terjadi kesalahan.') {
  return error?.friendlyMessage || error?.message || fallback;
}

/** Ringkasan dashboard: total nilai, jumlah PO, status, kurs. */
export async function getStats() {
  const res = await api.get('/stats');
  return res.data;
}

/** Daftar baris PO 2026 (satu baris = satu item pesanan). */
export async function getPOs(params = {}) {
  const res = await api.get('/pos', { params });
  return res.data;
}

/** Detail satu PO (semua baris item dengan `noPo` yang sama). */
export async function getPODetail(noPo) {
  const res = await api.get(`/pos/${encodeURIComponent(noPo)}`);
  return res.data;
}

/** Simpan PO baru (header + daftar item). */
export async function createPO(poData) {
  const res = await api.post('/pos', poData);
  return res.data;
}

/** Perbarui kolom tertentu pada seluruh baris item satu PO. */
export async function updatePO(noPo, updateData) {
  const res = await api.patch(`/pos/${encodeURIComponent(noPo)}`, updateData);
  return res.data;
}

/**
 * Batalkan PO (soft delete).
 *
 * Catatan penting: backend mendaftarkan handler ini sebagai
 * `router.delete('/api/pos/:noPo')` di dalam router yang sudah dipasang pada
 * `app.use('/api', …)`. Akibatnya URL yang benar-benar hidup adalah
 * `/api/api/pos/:noPo`, bukan `/api/pos/:noPo`. Karena backend tidak boleh
 * diubah dari sini, path ganda itu dipakai apa adanya dan diberi nama
 * konstan supaya jelas ini disengaja, bukan salah ketik.
 */
const CANCEL_PO_PATH = '/api/pos';

export async function cancelPO(noPo, reason) {
  const res = await api.delete(`${CANCEL_PO_PATH}/${encodeURIComponent(noPo)}`, {
    data: { reason },
  });
  return res.data;
}

/** Master material untuk validasi kode + autofill nama. */
export async function getMaterials(params = {}) {
  const res = await api.get('/materials', { params });
  return res.data;
}

/** Tarik ulang data dari Google Sheets ke cache lokal. */
export async function triggerSync() {
  const res = await api.post('/sync');
  return res.data;
}

/** Kurs USD/IDR Bank Indonesia. */
export async function getKursUsd(refresh = false) {
  const res = await api.get('/kurs/usd', { params: { refresh: !!refresh } });
  return res.data;
}

/** Paksa ambil kurs terbaru dari sumber. */
export async function refreshKursUsd() {
  const res = await api.post('/kurs/usd/refresh');
  return res.data;
}

/** Ekstraksi OCR untuk banyak berkas (foto atau PDF) sekaligus. */
export async function parseOcrFiles(files) {
  const formData = new FormData();
  for (const f of files) {
    formData.append('files', f);
  }
  const res = await api.post('/ocr/parse', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 180000,
  });
  return res.data;
}

/** Simpan hasil OCR yang sudah diverifikasi. */
export async function commitBatchOCR(pos) {
  const res = await api.post('/ocr/batch-commit', { pos });
  return res.data;
}

/**
 * Konverter universal: dokumen apa pun (foto/PDF) → blok teks + tabel.
 *
 * Berbeda dari `/ocr/parse` yang menebak jenis dokumen PO, endpoint ini
 * mempertahankan urutan asli isi dokumen, sehingga struk, invoice, atau nota
 * bensin tetap terbaca sebagai kop → tabel → total → catatan.
 */
export async function convertDocuments(files, { signal } = {}) {
  const formData = new FormData();
  for (const f of files) {
    formData.append('files', f);
  }
  const res = await api.post('/convert/parse', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    // Batas waktu diatur oleh ConversionContext (disesuaikan ukuran berkas),
    // jadi axios tidak memotong lebih dulu. `signal` dipakai tombol Batal.
    timeout: 0,
    signal,
  });
  return res.data;
}

/**
 * Ekspor blok hasil konversi menjadi berkas .xlsx atau .docx.
 *
 * Respons berupa biner, jadi galat HTTP juga datang sebagai Blob. Blob itu
 * dibaca ulang di sini supaya pesan dari backend (`{ error }`) tetap sampai
 * ke pengguna alih-alih tampil sebagai "Request failed with status code 500".
 */
export async function exportConverted({ title, blocks, target, saveDrive = false }) {
  try {
    const res = await api.post(
      '/convert/export',
      { title, blocks, target, saveDrive },
      { responseType: 'blob', timeout: 120000 }
    );

    const disposition = res.headers?.['content-disposition'] || '';
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
    const fallback = `konversi.${target === 'word' ? 'docx' : 'xlsx'}`;
    const filename = match ? decodeURIComponent(match[1]) : fallback;

    const rawUrl = res.headers?.['x-drive-url'];
    const rawErr = res.headers?.['x-drive-error'];
    return {
      blob: res.data,
      filename,
      driveUrl: rawUrl ? decodeURIComponent(rawUrl) : null,
      driveCount: Number(res.headers?.['x-drive-count'] || 0),
      driveError: rawErr ? decodeURIComponent(rawErr) : null,
    };
  } catch (error) {
    const payload = error?.response?.data;
    if (payload instanceof Blob) {
      try {
        const text = await payload.text();
        const parsed = JSON.parse(text);
        if (parsed?.error) {
          error.friendlyMessage = parsed.error;
        }
      } catch {
        /* biarkan describeError yang menentukan pesannya */
      }
    }
    throw error;
  }
}

/** Dokumen lampiran (DO, faktur, invoice) milik satu PO. */
export async function getPoDocuments(noPo, docType) {
  const res = await api.get(`/documents/po/${encodeURIComponent(noPo)}`, {
    params: { docType },
  });
  return res.data;
}

// ---------------------------------------------------------------------------
// Autentikasi & akun
// ---------------------------------------------------------------------------

export async function login(username, password) {
  const res = await api.post('/auth/login', { username, password });
  return res.data;
}

export async function logout() {
  const res = await api.post('/auth/logout');
  return res.data;
}

export async function getMe() {
  const res = await api.get('/auth/me');
  return res.data;
}

export async function getUsers() {
  const res = await api.get('/auth/users');
  return res.data;
}

export async function createUser(payload) {
  const res = await api.post('/auth/users', payload);
  return res.data;
}

export async function updateUser(id, payload) {
  const res = await api.patch(`/auth/users/${encodeURIComponent(id)}`, payload);
  return res.data;
}

export async function deleteUser(id) {
  const res = await api.delete(`/auth/users/${encodeURIComponent(id)}`);
  return res.data;
}

export async function changePassword(currentPassword, newPassword) {
  const res = await api.post('/auth/change-password', { currentPassword, newPassword });
  return res.data;
}

// ---------------------------------------------------------------------------
// Bot WhatsApp (OpenWA) & saklar fitur — admin
// ---------------------------------------------------------------------------

export async function getOpenwaOverview() {
  const res = await api.get('/openwa/overview');
  return res.data;
}

export async function createOpenwaSession(name) {
  const res = await api.post('/openwa/sessions', { name });
  return res.data;
}

export async function activateOpenwaSession(id) {
  const res = await api.post(`/openwa/sessions/${encodeURIComponent(id)}/activate`);
  return res.data;
}

export async function startOpenwaSession(id) {
  const res = await api.post(`/openwa/sessions/${encodeURIComponent(id)}/start`);
  return res.data;
}

export async function stopOpenwaSession(id) {
  const res = await api.post(`/openwa/sessions/${encodeURIComponent(id)}/stop`);
  return res.data;
}

export async function logoutOpenwaSession(id) {
  const res = await api.post(`/openwa/sessions/${encodeURIComponent(id)}/logout`);
  return res.data;
}

export async function deleteOpenwaSession(id) {
  const res = await api.delete(`/openwa/sessions/${encodeURIComponent(id)}`);
  return res.data;
}

export async function getOpenwaQr(id) {
  const res = await api.get(`/openwa/sessions/${encodeURIComponent(id)}/qr`);
  return res.data;
}

export async function getBotFeatures() {
  const res = await api.get('/openwa/features');
  return res.data;
}

export async function setBotFeature(key, enabled) {
  const res = await api.put(`/openwa/features/${encodeURIComponent(key)}`, { enabled });
  return res.data;
}

// ---------------------------------------------------------------------------
// Google Drive sync — admin
// ---------------------------------------------------------------------------

export async function getDriveAccounts() {
  const res = await api.get('/drive/accounts');
  return res.data;
}

export async function updatePrimaryDrive(payload) {
  const res = await api.put('/drive/accounts/primary', payload);
  return res.data;
}

export async function updateDriveAccount(id, payload) {
  const res = await api.put(`/drive/accounts/${encodeURIComponent(id)}`, payload);
  return res.data;
}

export async function testDriveAccount(id, folderUrlOrId) {
  const res = await api.post(`/drive/accounts/${encodeURIComponent(id)}/test`, { folderUrlOrId });
  return res.data;
}

export async function connectDriveAccount(name) {
  const res = await api.post('/drive/accounts/connect', { name });
  return res.data;
}

export async function deleteDriveAccount(id) {
  const res = await api.delete(`/drive/accounts/${encodeURIComponent(id)}`);
  return res.data;
}

export async function saveDriveSettings(payload) {
  const res = await api.put('/drive/settings', payload);
  return res.data;
}

export async function saveExportToDrive({ title, blocks, target }) {
  const res = await api.post('/drive/save-export', { title, blocks, target }, { timeout: 120000 });
  return res.data;
}

export default api;
