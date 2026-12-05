import { useCallback, useEffect, useState } from 'react';
import Card from '../ui/Card.jsx';
import Badge from '../ui/Badge.jsx';
import { ErrorState, LoadingState } from '../ui/States.jsx';
import { confirmAction, toast } from '../ui/Confirm.js';
import {
  connectDriveAccount,
  deleteDriveAccount,
  errorText,
  getDriveAccounts,
  saveDriveSettings,
  testDriveAccount,
  updateDriveAccount,
  updatePrimaryDrive,
} from '../../services/api.js';

/**
 * Pengaturan Google Drive.
 *
 * Akun utama memakai otorisasi bot yang sudah ada. Akun Google lain bisa
 * dihubungkan lewat OAuth; bila "mirror" aktif, setiap upload dan hasil
 * konversi dikirim juga ke folder akun tersebut.
 */
export default function DriveSettingsCard() {
  const [data, setData] = useState({ accounts: [], settings: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [connecting, setConnecting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getDriveAccounts();
      const accounts = res?.accounts || [];
      setData({ accounts, settings: res?.settings || {} });
      const next = {};
      for (const acc of accounts) {
        next[acc.id] = {
          folder: acc.folderUrl || acc.folderId || '',
          autoSubfolders: acc.autoSubfolders !== false,
          mirror: acc.mirror !== false,
        };
      }
      setDrafts(next);
    } catch (err) {
      setError(errorText(err, 'Gagal memuat pengaturan Google Drive.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const patchDraft = (id, patch) =>
    setDrafts((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), ...patch } }));

  const toggleGlobal = async (key) => {
    const next = !data.settings[key];
    setData((prev) => ({ ...prev, settings: { ...prev.settings, [key]: next } }));
    try {
      const res = await saveDriveSettings({ [key]: next });
      setData((prev) => ({ ...prev, settings: res.settings || prev.settings }));
      toast('Pengaturan tersimpan', 'success');
    } catch (err) {
      setData((prev) => ({ ...prev, settings: { ...prev.settings, [key]: !next } }));
      toast(errorText(err, 'Gagal menyimpan pengaturan'), 'error');
    }
  };

  const saveAccount = async (acc) => {
    const draft = drafts[acc.id] || {};
    setBusyId(acc.id);
    try {
      if (acc.isPrimary) {
        await updatePrimaryDrive({
          folderUrlOrId: draft.folder,
          autoSubfolders: draft.autoSubfolders,
        });
      } else {
        await updateDriveAccount(acc.id, {
          folderUrlOrId: draft.folder,
          autoSubfolders: draft.autoSubfolders,
          mirror: draft.mirror,
        });
      }
      toast('Folder Drive disimpan', 'success');
      await load();
    } catch (err) {
      toast(errorText(err, 'Gagal menyimpan folder'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const testAccount = async (acc) => {
    const draft = drafts[acc.id] || {};
    setBusyId(acc.id);
    try {
      const res = await testDriveAccount(acc.id, draft.folder || null);
      if (res?.success) {
        toast(`Folder "${res.folder?.name || 'Drive'}" dapat diakses`, 'success');
      } else {
        toast(res?.error || 'Folder tidak dapat diakses', 'error');
      }
    } catch (err) {
      toast(errorText(err, 'Gagal menguji folder'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const removeAccount = async (acc) => {
    const ok = await confirmAction({
      title: 'Hapus akun Drive?',
      html: `Akun <strong>${acc.email || acc.name}</strong> akan dilepas dari sinkronisasi. File yang sudah ada di Drive tidak dihapus.`,
      confirmText: 'Ya, hapus',
      danger: true,
    });
    if (!ok) return;
    setBusyId(acc.id);
    try {
      await deleteDriveAccount(acc.id);
      toast('Akun Drive dilepas', 'success');
      await load();
    } catch (err) {
      toast(errorText(err, 'Gagal menghapus akun'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const connect = async () => {
    setConnecting(true);
    try {
      const res = await connectDriveAccount('Akun Drive Lain');
      if (!res?.authUrl) throw new Error('URL otorisasi tidak diterima.');
      toast('Membuka halaman izin Google…', 'info');
      window.location.href = res.authUrl;
    } catch (err) {
      toast(errorText(err, 'Gagal memulai koneksi akun'), 'error');
      setConnecting(false);
    }
  };

  const settings = data.settings || {};
  const activeMirrors = data.accounts.filter((a) => !a.isPrimary && a.mirror).length;

  return (
    <Card
      title="Google Drive"
      subtitle={`Arsip upload & hasil konversi${activeMirrors ? ` · ${activeMirrors} akun mirror` : ''}`}
      action={
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={load} disabled={loading}>
          <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" />
          Muat ulang
        </button>
      }
    >
      {loading ? (
        <LoadingState message="Memuat pengaturan Drive…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <div>
          <div className="po-drive-global">
            <div className="form-check form-switch">
              <input
                className="form-check-input"
                type="checkbox"
                role="switch"
                id="drive-autosave-uploads"
                checked={settings.autoSaveUploads !== false}
                onChange={() => toggleGlobal('autoSaveUploads')}
              />
              <label className="form-check-label" htmlFor="drive-autosave-uploads">
                Simpan berkas upload ke Drive
              </label>
            </div>
            <div className="form-check form-switch">
              <input
                className="form-check-input"
                type="checkbox"
                role="switch"
                id="drive-autosave-exports"
                checked={settings.autoSaveExports !== false}
                onChange={() => toggleGlobal('autoSaveExports')}
              />
              <label className="form-check-label" htmlFor="drive-autosave-exports">
                Simpan hasil konversi ke Drive saat diunduh
              </label>
            </div>
          </div>

          {data.accounts.map((acc) => {
            const draft = drafts[acc.id] || {};
            const busy = busyId === acc.id;
            return (
              <div className="po-drive-acct" key={acc.id}>
                <div className="po-drive-head">
                  <div className="min-w-0">
                    <p className="po-drive-name mb-0">
                      {acc.isPrimary ? 'Akun Utama' : acc.name}
                      {acc.isPrimary && <span className="po-settings-you">Utama</span>}
                      {!acc.isPrimary && acc.mirror && <span className="po-settings-you">Mirror</span>}
                    </p>
                    <p className="po-drive-meta mb-0" title={acc.email || ''}>
                      {acc.email || 'Email tidak tersedia'}
                    </p>
                  </div>
                  <div className="po-drive-actions">
                    <Badge tone={acc.connected ? 'success' : 'warning'}>
                      {acc.connected ? 'Terhubung' : 'Belum'}
                    </Badge>
                    {!acc.isPrimary && (
                      <button
                        type="button"
                        className="btn btn-link btn-sm text-danger p-0"
                        onClick={() => removeAccount(acc)}
                        disabled={busy}
                        aria-label={`Hapus akun ${acc.email || acc.name}`}
                      >
                        <i className="bi bi-trash" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <label className="po-form-label" htmlFor={`drive-folder-${acc.id}`}>
                  Folder tujuan (URL atau ID)
                </label>
                <div className="po-drive-row">
                  <input
                    id={`drive-folder-${acc.id}`}
                    className="form-control form-control-sm mono"
                    value={draft.folder || ''}
                    onChange={(e) => patchDraft(acc.id, { folder: e.target.value })}
                    placeholder="https://drive.google.com/drive/folders/…"
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => saveAccount(acc)}
                    disabled={busy}
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => testAccount(acc)}
                    disabled={busy}
                  >
                    Uji
                  </button>
                </div>

                <div className="po-drive-flags">
                  <div className="form-check form-switch">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      role="switch"
                      id={`drive-subfolders-${acc.id}`}
                      checked={draft.autoSubfolders !== false}
                      onChange={(e) => patchDraft(acc.id, { autoSubfolders: e.target.checked })}
                    />
                    <label className="form-check-label" htmlFor={`drive-subfolders-${acc.id}`}>
                      Subfolder otomatis
                    </label>
                  </div>
                  {!acc.isPrimary && (
                    <div className="form-check form-switch">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        role="switch"
                        id={`drive-mirror-${acc.id}`}
                        checked={draft.mirror !== false}
                        onChange={(e) => patchDraft(acc.id, { mirror: e.target.checked })}
                      />
                      <label className="form-check-label" htmlFor={`drive-mirror-${acc.id}`}>
                        Ikut menerima salinan (mirror)
                      </label>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          <div className="po-drive-connect">
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={connect} disabled={connecting}>
              <i className="bi bi-google me-1" aria-hidden="true" />
              {connecting ? 'Membuka izin…' : 'Hubungkan Akun Google Lain'}
            </button>
            <p className="po-settings-hint mb-0">
              Anda akan diarahkan ke Google untuk memberi izin Drive, lalu kembali ke Pengaturan.
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}
