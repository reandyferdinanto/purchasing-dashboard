import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getMe, login as loginRequest, logout as logoutRequest, setAuthToken } from '../services/api.js';

const STORAGE_AUTH = 'botpo.auth';

const AuthContext = createContext(null);

function readStoredAuth() {
  try {
    const raw = localStorage.getItem(STORAGE_AUTH);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token) return null;
    // Token bertanda tangan punya masa berlaku sendiri, tetapi memeriksa
    // `expiresAt` lebih dulu menghindari satu permintaan yang pasti ditolak.
    if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredAuth(value) {
  try {
    if (value) localStorage.setItem(STORAGE_AUTH, JSON.stringify(value));
    else localStorage.removeItem(STORAGE_AUTH);
  } catch {
    /* storage diblokir (mode privat) — sesi tetap jalan sampai halaman ditutup */
  }
}

/**
 * Sesi login dashboard.
 *
 * Token disimpan di localStorage, bukan cookie HttpOnly, karena aplikasi ini
 * disajikan dari domain statis yang sama dengan API-nya. Konsekuensinya XSS
 * bisa membaca token; karena itu tidak ada satu pun `dangerouslySetInnerHTML`
 * di aplikasi ini dan semua isi dokumen OCR dirender sebagai teks React.
 *
 * `status` sengaja dibedakan tiga nilai supaya layar tidak berkedip:
 *   'checking' → token ada, sedang divalidasi ke server
 *   'authed'   → boleh merender dashboard
 *   'anon'     → tampilkan halaman login
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(readStoredAuth);
  const [status, setStatus] = useState(() => (readStoredAuth() ? 'checking' : 'anon'));

  // Sinkronkan header Authorization axios setiap kali sesi berubah.
  useEffect(() => {
    setAuthToken(session?.token || null);
  }, [session]);

  const clear = useCallback(() => {
    setSession(null);
    setStatus('anon');
    writeStoredAuth(null);
    setAuthToken(null);
  }, []);

  const apply = useCallback((payload) => {
    const next = { token: payload.token, user: payload.user, expiresAt: payload.expiresAt || null };
    setSession(next);
    setStatus('authed');
    writeStoredAuth(next);
    setAuthToken(next.token);
    return next;
  }, []);

  // Validasi token tersimpan saat halaman dimuat. Tanpa ini, token yang sudah
  // kedaluwarsa di server akan menghasilkan dashboard kosong berisi galat 401
  // alih-alih halaman login.
  useEffect(() => {
    const stored = readStoredAuth();
    if (!stored) {
      setStatus('anon');
      return undefined;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await getMe();
        if (cancelled) return;
        if (res?.user) {
          const next = { ...stored, user: res.user };
          setSession(next);
          writeStoredAuth(next);
          setStatus('authed');
        } else {
          clear();
        }
      } catch (err) {
        if (cancelled) return;
        // Jaringan bermasalah ≠ sesi berakhir. Biarkan pengguna masuk ke
        // dashboard dengan data terakhir daripada memaksa login ulang saat
        // backend sedang restart — kecuali server jelas menolak (401).
        if (err?.response?.status === 401 || err?.response?.status === 403) clear();
        else setStatus('authed');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clear]);

  // Token ditolak di tengah pemakaian (mis. password diganti di perangkat lain).
  useEffect(() => {
    const onUnauthorized = () => clear();
    window.addEventListener('botpo:unauthorized', onUnauthorized);
    return () => window.removeEventListener('botpo:unauthorized', onUnauthorized);
  }, [clear]);

  const login = useCallback(
    async (username, password) => {
      const res = await loginRequest(username, password);
      if (!res?.token) throw new Error('Server tidak mengirim token login.');
      return apply(res);
    },
    [apply]
  );

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      /* keluar tetap harus berhasil walau server tidak terjangkau */
    }
    clear();
  }, [clear]);

  /** Dipakai setelah ganti password: server menerbitkan token baru. */
  const replaceSession = useCallback(
    (payload) => {
      if (payload?.token) apply(payload);
    },
    [apply]
  );

  const value = useMemo(
    () => ({
      status,
      user: session?.user || null,
      token: session?.token || null,
      isAuthenticated: status === 'authed',
      isAdmin: session?.user?.role === 'admin',
      login,
      logout,
      replaceSession,
    }),
    [status, session, login, logout, replaceSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam <AuthProvider>');
  return ctx;
}
