import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useTheme } from '../contexts/ThemeContext.jsx';
import { errorText } from '../services/api.js';

/**
 * Halaman masuk dashboard.
 *
 * Cetak biru tampilan mengikuti `.authincation` template W3Admin, tetapi
 * susunannya sengaja asimetris: panel identitas di kiri, formulir di kanan.
 * Formulir tidak diletakkan di tengah kartu mengambang karena halaman ini
 * dibuka berulang kali setiap hari oleh orang yang sama — yang dibutuhkan
 * kecepatan, bukan pemandangan.
 *
 * Semua warna berasal dari token (`--po-*` dan variabel template), jadi
 * mode gelap ikut tanpa aturan tambahan.
 */

/**
 * Username bawaan dari `.env` (`VITE_ADMIN_USER`).
 *
 * HANYA untuk kenyamanan mengisi formulir. Password sengaja TIDAK pernah
 * diisi otomatis: nilai `VITE_*` disisipkan ke bundle yang dikirim ke
 * browser, jadi menaruh password di sini berarti membagikannya ke semua
 * pengunjung. Password sungguhan hanya ada sebagai hash di server.
 */
const DEFAULT_USER = (import.meta.env.VITE_ADMIN_USER || '').trim();

export default function LoginPage() {
  const { login, status } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [username, setUsername] = useState(DEFAULT_USER);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const usernameRef = useRef(null);

  // Kalau sesi ternyata masih sah (mis. pengguna menekan Back setelah masuk),
  // jangan tampilkan formulir lagi.
  useEffect(() => {
    if (status === 'authed') navigate('/dashboard', { replace: true });
  }, [status, navigate]);

  useEffect(() => {
    // Fokus ke password bila username sudah terisi: satu Tab lebih cepat.
    (username.trim() ? document.getElementById('login-password') : usernameRef.current)?.focus();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setError(null);

    if (!username.trim() || !password) {
      setError('Username dan password wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(errorText(err, 'Gagal masuk. Periksa username dan password.'));
      setPassword('');
      // Fokus kembali ke kolom password: pengguna hampir selalu hanya salah
      // mengetik di sana, dan memaksa Tab ulang memperlambat percobaan kedua.
      document.getElementById('login-password')?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="po-auth">
      <div className="po-auth-aside">
        <div className="po-auth-brand">
          <span className="po-brand-mark" aria-hidden="true">
            PO
          </span>
          <span className="po-auth-brand-text">Purchasing</span>
        </div>

        <div className="po-auth-pitch">
          <h1>Dashboard Purchasing</h1>
          <p>
            Satu tempat untuk PO 2026, penerimaan barang (GRPO), status pembayaran, dan konversi
            dokumen ke Excel atau Word.
          </p>

          <ul className="po-auth-points">
            <li>
              <i className="bi bi-table" aria-hidden="true" />
              <span>Sheet PO 2026 terbaca langsung dari Google Sheets</span>
            </li>
            <li>
              <i className="bi bi-upc-scan" aria-hidden="true" />
              <span>Foto dan PDF struk dikonversi jadi tabel yang bisa disalin</span>
            </li>
            <li>
              <i className="bi bi-shield-check" aria-hidden="true" />
              <span>Akses dibatasi akun internal, bukan tautan publik</span>
            </li>
          </ul>
        </div>

        <p className="po-auth-foot mb-0">
          Data bersumber dari spreadsheet internal. Hubungi admin bila akun Anda belum dibuat.
        </p>
      </div>

      <div className="po-auth-main">
        <button
          type="button"
          className="po-icon-btn po-auth-theme"
          onClick={toggleTheme}
          aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          title={isDark ? 'Mode terang' : 'Mode gelap'}
          aria-pressed={isDark}
        >
          <i className={`bi ${isDark ? 'bi-sun' : 'bi-moon-stars'}`} aria-hidden="true" />
        </button>

        <form className="po-auth-form" onSubmit={submit} noValidate>
          <header className="po-auth-head">
            <h2>Masuk</h2>
            <p>Gunakan akun dashboard yang diberikan admin.</p>
          </header>

          {error && (
            <div className="po-auth-alert" role="alert">
              <i className="bi bi-exclamation-triangle" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="po-auth-field">
            <label className="po-form-label" htmlFor="login-username">
              Username
            </label>
            <div className="po-auth-input">
              <i className="bi bi-person" aria-hidden="true" />
              <input
                id="login-username"
                ref={usernameRef}
                className="form-control"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck="false"
                placeholder="admin"
                disabled={submitting}
              />
            </div>
          </div>

          <div className="po-auth-field">
            <label className="po-form-label" htmlFor="login-password">
              Password
            </label>
            <div className="po-auth-input">
              <i className="bi bi-lock" aria-hidden="true" />
              <input
                id="login-password"
                className="form-control"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Password"
                disabled={submitting}
                aria-invalid={Boolean(error)}
              />
              <button
                type="button"
                className="po-auth-eye"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                aria-pressed={showPassword}
                tabIndex={0}
              >
                <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} aria-hidden="true" />
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary po-auth-submit" disabled={submitting}>
            {submitting ? (
              <>
                <i className="bi bi-arrow-repeat spin me-2" aria-hidden="true" />
                Memeriksa…
              </>
            ) : (
              <>
                <i className="bi bi-box-arrow-in-right me-2" aria-hidden="true" />
                Masuk
              </>
            )}
          </button>

          <p className="po-auth-note mb-0">
            <i className="bi bi-info-circle" aria-hidden="true" />
            Lupa password? Admin dapat meresetnya dari menu Pengaturan.
          </p>
        </form>
      </div>
    </div>
  );
}
