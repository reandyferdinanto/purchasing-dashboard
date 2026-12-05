import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';
import Modal from '../components/ui/Modal.jsx';
import { toast } from '../components/ui/Confirm.js';
import { LoadingState, ErrorState, EmptyState } from '../components/ui/States.jsx';
import {
  changePassword,
  createUser,
  deleteUser,
  errorText,
  getUsers,
  updateUser,
} from '../services/api.js';
import { formatDate } from '../lib/format.js';
import BotWhatsappCard from '../components/settings/BotWhatsappCard.jsx';
import BotFeaturesCard from '../components/settings/BotFeaturesCard.jsx';
import DriveSettingsCard from '../components/settings/DriveSettingsCard.jsx';

/**
 * Pengaturan akun & keamanan.
 *
 * Dua urusan yang ditangani di sini sengaja dipisah tegas:
 *
 *   1. Keamanan akun sendiri — ganti password. Siapa pun yang login boleh.
 *   2. Kelola pengguna — tambah, ubah nama/peran, reset password, hapus.
 *      Hanya admin. UI menyembunyikan tombolnya untuk viewer, dan server
 *      tetap menolak (403) bila viewer memanggil endpoint-nya langsung.
 *
 * Password tidak pernah ditampilkan kembali setelah disimpan: server hanya
 * mengirim salinan tanpa hash, dan formulir selalu kosong saat dibuka.
 */

const ROLE_LABEL = { admin: 'Admin', viewer: 'Hanya lihat' };

function passwordStrength(password) {
  if (!password) return { score: 0, label: '', hint: '' };
  let score = 0;
  if (password.length >= 5) score += 1;
  if (password.length >= 10) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 2) return { score, label: 'Lemah', hint: 'Tambahkan panjang atau variasi karakter.' };
  if (score <= 3) return { score, label: 'Cukup', hint: 'Sudah bisa dipakai, lebih panjang lebih baik.' };
  return { score, label: 'Kuat', hint: '' };
}

function StrengthMeter({ password }) {
  const { score, label, hint } = passwordStrength(password);
  if (!password) return null;

  return (
    <div className="po-strength" aria-live="polite">
      <div className="po-strength-bars" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((step) => (
          <span key={step} className={score >= step ? 'is-on' : ''} />
        ))}
      </div>
      <p className="mb-0">
        Kekuatan: <strong>{label}</strong>
        {hint && <span className="po-strength-hint"> · {hint}</span>}
      </p>
    </div>
  );
}

export default function SettingsPage() {
  const { user, isAdmin, replaceSession } = useAuth();

  // --- Akun sendiri -------------------------------------------------------
  const [selfForm, setSelfForm] = useState({ current: '', next: '', confirm: '' });
  const [selfError, setSelfError] = useState(null);
  const [selfBusy, setSelfBusy] = useState(false);

  // --- Daftar pengguna ----------------------------------------------------
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // --- Modal tambah/ubah --------------------------------------------------
  const [editor, setEditor] = useState(null); // { mode:'create' } | { mode:'edit', user }
  const [form, setForm] = useState({ username: '', name: '', role: 'admin', password: '' });
  const [formError, setFormError] = useState(null);
  const [formBusy, setFormBusy] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await getUsers();
      setUsers(res?.users || []);
    } catch (err) {
      setLoadError(errorText(err, 'Gagal memuat daftar pengguna.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // --- Ganti password sendiri --------------------------------------------
  const submitSelf = async (e) => {
    e.preventDefault();
    setSelfError(null);

    if (!selfForm.current) return setSelfError('Masukkan password saat ini.');
    // 5 karakter, bukan 6: password bawaan `admin` hanya 5 huruf. Batas ini
    // harus sama dengan validasi server, kalau tidak pengguna tidak bisa
    // mengembalikan password ke nilai awal.
    if (selfForm.next.length < 5) return setSelfError('Password baru minimal 5 karakter.');
    if (selfForm.next !== selfForm.confirm) return setSelfError('Konfirmasi password tidak cocok.');
    if (selfForm.next === selfForm.current) {
      return setSelfError('Password baru harus berbeda dari password lama.');
    }

    setSelfBusy(true);
    try {
      const res = await changePassword(selfForm.current, selfForm.next);
      // Server menaikkan versi token saat password diganti, jadi sesi ini
      // harus memakai token baru atau langsung tertolak pada request berikut.
      replaceSession(res);
      setSelfForm({ current: '', next: '', confirm: '' });
      toast('Password berhasil diganti');
    } catch (err) {
      setSelfError(errorText(err, 'Gagal mengganti password.'));
    } finally {
      setSelfBusy(false);
    }
  };

  // --- Modal ---------------------------------------------------------------
  const openCreate = () => {
    setForm({ username: '', name: '', role: 'admin', password: '' });
    setFormError(null);
    setEditor({ mode: 'create' });
  };

  const openEdit = (target) => {
    setForm({ username: target.username, name: target.name || '', role: target.role, password: '' });
    setFormError(null);
    setEditor({ mode: 'edit', user: target });
  };

  const submitEditor = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (editor.mode === 'create') {
      if (!form.username.trim()) return setFormError('Username wajib diisi.');
      if (form.password.length < 5) return setFormError('Password minimal 5 karakter.');
    } else if (form.password && form.password.length < 5) {
      return setFormError('Password baru minimal 5 karakter.');
    }

    setFormBusy(true);
    try {
      if (editor.mode === 'create') {
        await createUser({
          username: form.username.trim(),
          name: form.name.trim(),
          role: form.role,
          password: form.password,
        });
        toast('Pengguna ditambahkan');
      } else {
        const payload = { name: form.name.trim(), role: form.role };
        if (form.password) payload.password = form.password;
        await updateUser(editor.user.id, payload);
        toast(form.password ? 'Pengguna diperbarui & password direset' : 'Pengguna diperbarui');
      }
      setEditor(null);
      await load();
    } catch (err) {
      setFormError(errorText(err, 'Gagal menyimpan pengguna.'));
    } finally {
      setFormBusy(false);
    }
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    setDeleteBusy(true);
    try {
      await deleteUser(confirmDelete.id);
      toast('Pengguna dihapus');
      setConfirmDelete(null);
      await load();
    } catch (err) {
      toast(errorText(err, 'Gagal menghapus pengguna'), 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  const adminCount = useMemo(() => users.filter((u) => u.role === 'admin').length, [users]);

  // Navigasi 3 bagian. Hanya satu bagian dirender sekaligus agar halaman
  // pendek dan tidak salah klik. Tab admin disembunyikan untuk viewer.
  const [tab, setTab] = useState('akun');

  useEffect(() => {
    if (!isAdmin) return;
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash.replace('#', '');
    if (hash === 'bot' || hash === 'drive') {
      setTab(hash);
    } else if (params.get('drive') === 'connected') {
      setTab('drive');
      toast('Akun Drive terhubung. Atur folder tujuannya di bawah.');
    }
  }, [isAdmin]);

  const selectTab = (next) => {
    setTab(next);
    try {
      window.history.replaceState(null, '', `#${next}`);
    } catch {
      /* abaikan bila history diblokir */
    }
  };

  return (
    <>
      <ul className="nav nav-tabs po-settings-tabs" role="tablist" aria-label="Bagian pengaturan">
        <li className="nav-item" role="presentation">
          <button
            type="button"
            role="tab"
            className={`nav-link ${tab === 'akun' ? 'active' : ''}`.trim()}
            aria-selected={tab === 'akun'}
            aria-controls="settings-akun"
            onClick={() => selectTab('akun')}
          >
            <i className="bi bi-person-gear me-1" aria-hidden="true" />
            Akun &amp; Keamanan
          </button>
        </li>
        {isAdmin && (
          <li className="nav-item" role="presentation">
            <button
              type="button"
              role="tab"
              className={`nav-link ${tab === 'bot' ? 'active' : ''}`.trim()}
              aria-selected={tab === 'bot'}
              aria-controls="settings-bot"
              onClick={() => selectTab('bot')}
            >
              <i className="bi bi-whatsapp me-1" aria-hidden="true" />
              Bot WhatsApp
            </button>
          </li>
        )}
        {isAdmin && (
          <li className="nav-item" role="presentation">
            <button
              type="button"
              role="tab"
              className={`nav-link ${tab === 'drive' ? 'active' : ''}`.trim()}
              aria-selected={tab === 'drive'}
              aria-controls="settings-drive"
              onClick={() => selectTab('drive')}
            >
              <i className="bi bi-google me-1" aria-hidden="true" />
              Google Drive
            </button>
          </li>
        )}
      </ul>

      {tab === 'akun' && (
      <div className="row g-3" id="settings-akun" role="tabpanel">
        {/* ---------------- Keamanan akun sendiri ---------------- */}
        <div className="col-xl-5">
          <div className="card po-settings-card">
            <div className="card-header">
              <div className="po-card-heading">
                <h4 className="card-title mb-0">Keamanan Akun</h4>
                <p className="po-card-sub mb-0">Password untuk akun yang sedang Anda pakai</p>
              </div>
            </div>
            <div className="card-body">
              <div className="po-settings-identity">
                <span className="po-settings-avatar" aria-hidden="true">
                  {(user?.name || user?.username || '?').slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="po-settings-name mb-0">{user?.name || user?.username}</p>
                  <p className="po-settings-meta mb-0">
                    <span className="mono">@{user?.username}</span>
                    <span className="po-settings-dot" aria-hidden="true">
                      ·
                    </span>
                    {ROLE_LABEL[user?.role] || user?.role}
                  </p>
                </div>
              </div>

              <form onSubmit={submitSelf} noValidate>
                {selfError && (
                  <div className="alert alert-danger py-2 po-settings-alert" role="alert">
                    {selfError}
                  </div>
                )}

                <div className="po-auth-field">
                  <label className="po-form-label" htmlFor="self-current">
                    Password saat ini
                  </label>
                  <input
                    id="self-current"
                    className="form-control"
                    type="password"
                    autoComplete="current-password"
                    value={selfForm.current}
                    onChange={(e) => setSelfForm((p) => ({ ...p, current: e.target.value }))}
                    disabled={selfBusy}
                  />
                </div>

                <div className="po-auth-field">
                  <label className="po-form-label" htmlFor="self-next">
                    Password baru
                  </label>
                  <input
                    id="self-next"
                    className="form-control"
                    type="password"
                    autoComplete="new-password"
                    value={selfForm.next}
                    onChange={(e) => setSelfForm((p) => ({ ...p, next: e.target.value }))}
                    disabled={selfBusy}
                  />
                  <StrengthMeter password={selfForm.next} />
                </div>

                <div className="po-auth-field">
                  <label className="po-form-label" htmlFor="self-confirm">
                    Ulangi password baru
                  </label>
                  <input
                    id="self-confirm"
                    className={`form-control ${
                      selfForm.confirm && selfForm.confirm !== selfForm.next ? 'is-invalid' : ''
                    }`.trim()}
                    type="password"
                    autoComplete="new-password"
                    value={selfForm.confirm}
                    onChange={(e) => setSelfForm((p) => ({ ...p, confirm: e.target.value }))}
                    disabled={selfBusy}
                  />
                  {selfForm.confirm && selfForm.confirm !== selfForm.next && (
                    <div className="po-error">Konfirmasi belum sama.</div>
                  )}
                </div>

                <button type="submit" className="btn btn-primary w-100" disabled={selfBusy}>
                  {selfBusy ? (
                    <>
                      <i className="bi bi-arrow-repeat spin me-2" aria-hidden="true" />
                      Menyimpan…
                    </>
                  ) : (
                    <>
                      <i className="bi bi-key me-2" aria-hidden="true" />
                      Ganti Password
                    </>
                  )}
                </button>

                <p className="po-settings-hint mb-0">
                  <i className="bi bi-info-circle" aria-hidden="true" />
                  Setelah password diganti, perangkat lain yang masih masuk akan diminta login ulang.
                </p>
              </form>
            </div>
          </div>
        </div>

        {/* ---------------- Kelola pengguna ---------------- */}
        <div className="col-xl-7">
          <div className="card po-settings-card">
            <div className="card-header">
              <div className="po-card-heading">
                <h4 className="card-title mb-0">Pengguna Dashboard</h4>
                <p className="po-card-sub mb-0">
                  {isAdmin
                    ? `${users.length} akun · ${adminCount} admin`
                    : 'Hanya admin yang dapat menambah atau mengubah akun'}
                </p>
              </div>
              <div className="po-card-action">
                {isAdmin && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
                    <i className="bi bi-person-plus me-1" aria-hidden="true" />
                    Tambah Pengguna
                  </button>
                )}
              </div>
            </div>

            <div className="card-body p-0">
              {loading ? (
                <LoadingState message="Memuat pengguna…" />
              ) : loadError ? (
                <ErrorState message={loadError} onRetry={load} />
              ) : users.length === 0 ? (
                <EmptyState
                  icon="bi-people"
                  title="Belum ada pengguna"
                  message="Tambahkan akun agar rekan lain bisa masuk ke dashboard."
                  action={
                    isAdmin ? (
                      <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
                        Tambah Pengguna
                      </button>
                    ) : null
                  }
                />
              ) : (
                <div className="table-responsive">
                  <table className="table po-settings-table mb-0">
                    <thead>
                      <tr>
                        <th scope="col">Pengguna</th>
                        <th scope="col">Peran</th>
                        <th scope="col" className="d-none d-lg-table-cell">
                          Terakhir masuk
                        </th>
                        {isAdmin && (
                          <th scope="col" className="text-end">
                            Aksi
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((row) => {
                        const isSelf = row.id === user?.id;
                        const isLastAdmin = row.role === 'admin' && adminCount <= 1;

                        return (
                          <tr key={row.id}>
                            <td>
                              <div className="po-settings-user">
                                <span className="po-settings-avatar is-sm" aria-hidden="true">
                                  {(row.name || row.username || '?').slice(0, 1).toUpperCase()}
                                </span>
                                <div className="min-w-0">
                                  <p className="po-settings-name mb-0">
                                    {row.name || row.username}
                                    {isSelf && <span className="po-settings-you">Anda</span>}
                                  </p>
                                  <p className="po-settings-meta mb-0 mono">@{row.username}</p>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span
                                className={`badge badge-sm border-0 light ${
                                  row.role === 'admin' ? 'badge-primary' : 'badge-secondary'
                                }`}
                              >
                                {ROLE_LABEL[row.role] || row.role}
                              </span>
                            </td>
                            <td className="d-none d-lg-table-cell">
                              <span className="po-settings-when">
                                {row.lastLoginAt
                                  ? formatDate(row.lastLoginAt.slice(0, 10))
                                  : 'Belum pernah'}
                              </span>
                            </td>
                            {isAdmin && (
                              <td className="text-end">
                                <div className="po-settings-actions">
                                  <button
                                    type="button"
                                    className="btn btn-outline-primary btn-sm"
                                    onClick={() => openEdit(row)}
                                    aria-label={`Ubah akun ${row.username}`}
                                  >
                                    <i className="bi bi-pencil" aria-hidden="true" />
                                    <span className="d-none d-md-inline ms-1">Ubah</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-outline-secondary btn-sm"
                                    onClick={() => setConfirmDelete(row)}
                                    disabled={isSelf || isLastAdmin}
                                    aria-label={`Hapus akun ${row.username}`}
                                    title={
                                      isSelf
                                        ? 'Tidak bisa menghapus akun yang sedang dipakai'
                                        : isLastAdmin
                                          ? 'Admin terakhir tidak bisa dihapus'
                                          : 'Hapus akun'
                                    }
                                  >
                                    <i className="bi bi-trash" aria-hidden="true" />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {isAdmin && users.length > 0 && (
              <div className="card-footer po-settings-foot">
                <p className="mb-0">
                  <i className="bi bi-shield-lock" aria-hidden="true" />
                  Password disimpan sebagai hash scrypt. Admin dapat mereset password pengguna tanpa
                  mengetahui password lamanya.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* ---------------- Bot WhatsApp & fitur (admin) ---------------- */}
      {isAdmin && tab === 'bot' && (
        <div className="row g-3" id="settings-bot" role="tabpanel">
          <div className="col-xl-7">
            <BotWhatsappCard />
          </div>
          <div className="col-xl-5">
            <BotFeaturesCard />
          </div>
        </div>
      )}

      {/* ---------------- Google Drive (admin) ---------------- */}
      {isAdmin && tab === 'drive' && (
        <div id="settings-drive" role="tabpanel">
          <DriveSettingsCard />
        </div>
      )}

      {/* ---------------- Modal tambah / ubah ---------------- */}
      <Modal
        open={Boolean(editor)}
        onClose={() => setEditor(null)}
        title={editor?.mode === 'create' ? 'Tambah Pengguna' : `Ubah ${editor?.user?.username || ''}`}
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => setEditor(null)}
              disabled={formBusy}
            >
              Batal
            </button>
            <button type="submit" form="user-editor-form" className="btn btn-primary" disabled={formBusy}>
              {formBusy ? 'Menyimpan…' : 'Simpan'}
            </button>
          </>
        }
      >
        <form id="user-editor-form" onSubmit={submitEditor} noValidate>
          {formError && (
            <div className="alert alert-danger py-2" role="alert">
              {formError}
            </div>
          )}

          <div className="mb-3">
            <label className="po-form-label" htmlFor="editor-username">
              Username <span className="po-req">*</span>
            </label>
            <input
              id="editor-username"
              className="form-control mono"
              value={form.username}
              onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
              disabled={editor?.mode === 'edit'}
              autoCapitalize="none"
              spellCheck="false"
              placeholder="budi.purchasing"
            />
            {editor?.mode === 'edit' ? (
              <p className="po-settings-hint mb-0">Username tidak bisa diubah setelah dibuat.</p>
            ) : (
              <p className="po-settings-hint mb-0">Huruf kecil, angka, titik, garis bawah, atau strip.</p>
            )}
          </div>

          <div className="mb-3">
            <label className="po-form-label" htmlFor="editor-name">
              Nama tampilan
            </label>
            <input
              id="editor-name"
              className="form-control"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Budi Santoso"
            />
          </div>

          <div className="mb-3">
            <label className="po-form-label" htmlFor="editor-role">
              Peran
            </label>
            <select
              id="editor-role"
              className="form-select"
              value={form.role}
              onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
            >
              <option value="admin">Admin — bisa mengelola akun & data</option>
              <option value="viewer">Hanya lihat — tanpa akses Pengaturan</option>
            </select>
          </div>

          <div className="mb-1">
            <label className="po-form-label" htmlFor="editor-password">
              {editor?.mode === 'create' ? 'Password' : 'Password baru'}{' '}
              {editor?.mode === 'create' && <span className="po-req">*</span>}
            </label>
            <input
              id="editor-password"
              className="form-control"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              placeholder={editor?.mode === 'edit' ? 'Kosongkan bila tidak direset' : 'Minimal 5 karakter'}
            />
            <StrengthMeter password={form.password} />
            {editor?.mode === 'edit' && (
              <p className="po-settings-hint mb-0">
                Mengisi kolom ini akan mereset password pengguna dan mengeluarkannya dari sesi lama.
              </p>
            )}
          </div>
        </form>
      </Modal>

      {/* ---------------- Konfirmasi hapus ---------------- */}
      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Hapus pengguna?"
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => setConfirmDelete(null)}
              disabled={deleteBusy}
            >
              Batal
            </button>
            <button type="button" className="btn btn-danger" onClick={doDelete} disabled={deleteBusy}>
              {deleteBusy ? 'Menghapus…' : 'Hapus'}
            </button>
          </>
        }
      >
        <p className="mb-1">
          Akun <strong>{confirmDelete?.username}</strong> akan dihapus dan tidak bisa masuk lagi.
        </p>
        <p className="mb-0 po-settings-hint">Riwayat PO tidak terhapus — hanya akses akunnya.</p>
      </Modal>
    </>
  );
}
