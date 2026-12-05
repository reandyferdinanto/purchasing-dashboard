import { useCallback, useEffect, useRef, useState } from 'react';
import Card from '../ui/Card.jsx';
import Badge from '../ui/Badge.jsx';
import Modal from '../ui/Modal.jsx';
import { EmptyState, ErrorState, LoadingState } from '../ui/States.jsx';
import { confirmAction, toast } from '../ui/Confirm.js';
import {
  activateOpenwaSession,
  createOpenwaSession,
  deleteOpenwaSession,
  errorText,
  getOpenwaOverview,
  getOpenwaQr,
  startOpenwaSession,
  stopOpenwaSession,
} from '../../services/api.js';

/**
 * Pengelolaan nomor WhatsApp bot lewat OpenWA.
 *
 * Setiap "sesi" OpenWA adalah satu nomor WhatsApp. Hanya satu sesi yang
 * dipakai bot pada satu waktu (sesi aktif). Menambah nomor berarti membuat
 * sesi baru lalu memindai QR; mengganti nomor berarti mengaktifkan sesi lain;
 * menghapus nomor hanya boleh untuk sesi yang tidak sedang aktif.
 */

const STATUS_LABEL = {
  created: 'Belum dijalankan',
  initializing: 'Menyiapkan',
  qr_ready: 'Menunggu QR',
  authenticating: 'Menghubungkan',
  ready: 'Terhubung',
  disconnected: 'Terputus',
  action_required: 'Perlu tindakan',
  failed: 'Gagal',
};

const STATUS_TONE = {
  ready: 'success',
  qr_ready: 'warning',
  initializing: 'warning',
  authenticating: 'warning',
  created: 'info',
  disconnected: 'info',
  action_required: 'danger',
  failed: 'danger',
};

function statusLabel(status) {
  return STATUS_LABEL[status] || status || 'Tidak diketahui';
}

export default function BotWhatsappCard() {
  const [data, setData] = useState({ sessions: [], activeSessionId: '', webhookUrl: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState('');
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState(null);

  const [qr, setQr] = useState(null); // { session, qrCode, status, error, loading }
  const qrRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getOpenwaOverview();
      setData({
        sessions: res?.sessions || [],
        activeSessionId: res?.activeSessionId || '',
        webhookUrl: res?.webhookUrl || '',
      });
      return res;
    } catch (err) {
      setError(errorText(err, 'Gagal memuat nomor WhatsApp.'));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Polling QR selama modal terbuka: QR WhatsApp berganti tiap beberapa detik
  // dan status berubah dari qr_ready → authenticating → ready.
  useEffect(() => {
    if (!qr?.session?.id) return undefined;
    let cancelled = false;

    const tick = async () => {
      try {
        const res = await getOpenwaQr(qr.session.id);
        if (cancelled) return;
        setQr((prev) =>
          prev && prev.session?.id === qr.session.id
            ? { ...prev, qrCode: res?.qrCode || null, status: res?.status || prev.status, error: null }
            : prev
        );
        if (res?.status === 'ready') {
          toast('Nomor WhatsApp berhasil terhubung', 'success');
          setQr(null);
          await load();
        }
      } catch (err) {
        if (!cancelled) {
          setQr((prev) => (prev ? { ...prev, error: errorText(err, 'Gagal memuat QR.') } : prev));
        }
      }
    };

    tick();
    qrRef.current = setInterval(tick, 3000);
    return () => {
      cancelled = true;
      if (qrRef.current) clearInterval(qrRef.current);
      qrRef.current = null;
    };
  }, [qr?.session?.id, load]);

  const startQr = async (session) => {
    if (session.status === 'ready') {
      toast('Nomor ini sudah terhubung.', 'info');
      return;
    }
    setBusyId(session.id);
    try {
      if (session.status !== 'qr_ready') {
        await startOpenwaSession(session.id);
      }
      const first = await getOpenwaQr(session.id);
      setQr({ session, qrCode: first?.qrCode || null, status: first?.status || session.status, error: null });
      await load();
    } catch (err) {
      toast(errorText(err, 'Gagal membuka QR.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const activate = async (session) => {
    setBusyId(session.id);
    try {
      await activateOpenwaSession(session.id);
      toast(`Nomor ${session.phone || session.name} sekarang dipakai bot`, 'success');
      await load();
    } catch (err) {
      toast(errorText(err, 'Gagal mengaktifkan nomor.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const toggleRun = async (session) => {
    setBusyId(session.id);
    try {
      if (session.status === 'ready') {
        await stopOpenwaSession(session.id);
        toast('Sesi dihentikan', 'info');
      } else {
        await startOpenwaSession(session.id);
        toast('Sesi dijalankan', 'info');
      }
      await load();
    } catch (err) {
      toast(errorText(err, 'Gagal mengubah status sesi.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (session) => {
    const ok = await confirmAction({
      title: 'Hapus nomor WhatsApp?',
      html: `Sesi <strong>${session.phone || session.name}</strong> akan dihapus dari OpenWA. Tindakan ini tidak bisa dibatalkan.`,
      confirmText: 'Ya, hapus',
      danger: true,
    });
    if (!ok) return;

    setBusyId(session.id);
    try {
      await deleteOpenwaSession(session.id);
      toast('Nomor dihapus', 'success');
      await load();
    } catch (err) {
      toast(errorText(err, 'Gagal menghapus nomor.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const submitAdd = async (e) => {
    e.preventDefault();
    setAddError(null);
    const name = addName.trim();
    if (!/^[a-zA-Z0-9-]{3,50}$/.test(name)) {
      return setAddError('Nama sesi 3-50 karakter, hanya huruf, angka, dan tanda hubung.');
    }

    setAddBusy(true);
    try {
      const res = await createOpenwaSession(name);
      const session = res?.session;
      setAddOpen(false);
      setAddName('');
      await load();
      if (session?.id) {
        toast('Nomor baru dibuat. Pindai QR untuk menghubungkan.', 'success');
        await startQr(session);
      }
    } catch (err) {
      setAddError(errorText(err, 'Gagal menambah nomor.'));
    } finally {
      setAddBusy(false);
    }
  };

  const activeSession = data.sessions.find((s) => s.id === data.activeSessionId) || null;
  const subtitle = activeSession
    ? `Aktif: ${activeSession.phone || activeSession.name}`
    : 'Belum ada nomor aktif';

  return (
    <>
      <Card
        title="Bot WhatsApp (OpenWA)"
        subtitle={subtitle}
        action={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            Tambah Nomor
          </button>
        }
        bodyClassName="p-0"
      >
        {loading ? (
          <LoadingState message="Memuat nomor WhatsApp…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : data.sessions.length === 0 ? (
          <EmptyState
            icon="bi-whatsapp"
            title="Belum ada nomor terdaftar"
            message="Tambahkan satu nomor WhatsApp, lalu pindai QR dari WhatsApp di ponsel."
            action={
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>
                Tambah Nomor
              </button>
            }
          />
        ) : (
          <div className="table-responsive">
            <table className="table po-settings-table mb-0">
              <thead>
                <tr>
                  <th scope="col">Nomor / Sesi</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="d-none d-lg-table-cell">
                    Webhook
                  </th>
                  <th scope="col" className="text-end">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.sessions.map((session) => {
                  const isActive = session.id === data.activeSessionId;
                  const busy = busyId === session.id;
                  return (
                    <tr key={session.id}>
                      <td>
                        <div className="po-settings-user">
                          <span className="po-settings-avatar is-sm" aria-hidden="true">
                            <i className="bi bi-whatsapp" />
                          </span>
                          <div className="min-w-0">
                            <p className="po-settings-name mb-0">
                              {session.phone || 'Belum tertaut'}
                              {isActive && <span className="po-settings-you">Aktif</span>}
                            </p>
                            <p className="po-settings-meta mb-0">
                              <span className="mono">{session.name}</span>
                              {session.pushName && (
                                <>
                                  <span className="po-settings-dot" aria-hidden="true">
                                    ·
                                  </span>
                                  {session.pushName}
                                </>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Badge tone={STATUS_TONE[session.status] || 'info'}>{statusLabel(session.status)}</Badge>
                      </td>
                      <td className="d-none d-lg-table-cell">
                        <span className="po-settings-when">{session.status === 'ready' ? 'Terhubung' : 'Menunggu'}</span>
                      </td>
                      <td className="text-end">
                        <div className="po-settings-actions">
                          {!isActive && (
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm"
                              onClick={() => activate(session)}
                              disabled={busy}
                              title="Jadikan nomor aktif bot"
                            >
                              <i className="bi bi-check2-circle" aria-hidden="true" />
                              <span className="d-none d-md-inline ms-1">Aktifkan</span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => startQr(session)}
                            disabled={busy}
                            title="Tampilkan QR untuk menautkan WhatsApp"
                            aria-label={`Tampilkan QR sesi ${session.name}`}
                          >
                            <i className="bi bi-qr-code" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => toggleRun(session)}
                            disabled={busy}
                            title={session.status === 'ready' ? 'Hentikan sesi' : 'Jalankan sesi'}
                            aria-label={session.status === 'ready' ? 'Hentikan sesi' : 'Jalankan sesi'}
                          >
                            <i
                              className={`bi ${session.status === 'ready' ? 'bi-pause' : 'bi-play'}`}
                              aria-hidden="true"
                            />
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => remove(session)}
                            disabled={busy || isActive}
                            aria-label={`Hapus nomor ${session.name}`}
                            title={
                              isActive
                                ? 'Sesi aktif tidak bisa dihapus. Aktifkan nomor lain dulu.'
                                : 'Hapus nomor'
                            }
                          >
                            <i className="bi bi-trash" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data.webhookUrl && (
          <div className="card-footer po-settings-foot">
            <p className="mb-0">
              <i className="bi bi-broadcast" aria-hidden="true" />
              Pesan masuk diteruskan ke <span className="mono">{data.webhookUrl}</span>
            </p>
          </div>
        )}
      </Card>

      {/* Modal tambah nomor */}
      <Modal
        open={addOpen}
        onClose={() => (addBusy ? null : setAddOpen(false))}
        title="Tambah Nomor WhatsApp"
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => setAddOpen(false)}
              disabled={addBusy}
            >
              Batal
            </button>
            <button type="submit" form="bot-add-form" className="btn btn-primary" disabled={addBusy}>
              {addBusy ? 'Membuat…' : 'Buat & Tampilkan QR'}
            </button>
          </>
        }
      >
        <form id="bot-add-form" onSubmit={submitAdd} noValidate>
          {addError && (
            <div className="alert alert-danger py-2 po-settings-alert" role="alert">
              {addError}
            </div>
          )}
          <div className="mb-3">
            <label className="po-form-label" htmlFor="bot-session-name">
              Nama sesi <span className="po-req">*</span>
            </label>
            <input
              id="bot-session-name"
              className="form-control mono"
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
              placeholder="purchasing-2"
              autoCapitalize="none"
              spellCheck="false"
              disabled={addBusy}
            />
            <p className="po-settings-hint mb-0">Huruf, angka, dan tanda hubung. Contoh: purchasing-2.</p>
          </div>
          <p className="po-settings-hint mb-0">
            Setelah dibuat, QR akan muncul. Buka WhatsApp di ponsel → Perangkat tertaut → Tautkan
            perangkat, lalu pindai QR.
          </p>
        </form>
      </Modal>

      {/* Modal QR */}
      <Modal
        open={Boolean(qr)}
        onClose={() => setQr(null)}
        title="Tautkan WhatsApp"
        size="sm"
        footer={
          <button type="button" className="btn btn-outline-secondary" onClick={() => setQr(null)}>
            Tutup
          </button>
        }
      >
        {qr?.error ? (
          <ErrorState message={qr.error} onRetry={() => startQr(qr.session)} />
        ) : (
          <>
            <p className="mb-2">
              Buka <strong>WhatsApp → Perangkat tertaut → Tautkan perangkat</strong>, lalu pindai kode
              ini.
            </p>
            <div className="po-qr-frame">
              {qr?.qrCode ? (
                <img className="po-qr-img" src={qr.qrCode} alt="Kode QR WhatsApp" />
              ) : (
                <LoadingState message="Menyiapkan QR…" />
              )}
            </div>
            <p className="po-settings-hint mb-0" aria-live="polite">
              Status: <strong>{statusLabel(qr?.status)}</strong>
              {qr?.status !== 'ready' && ' · QR diperbarui otomatis'}
            </p>
          </>
        )}
      </Modal>
    </>
  );
}
