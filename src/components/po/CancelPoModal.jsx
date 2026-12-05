import { useState } from 'react';
import Modal from '../ui/Modal.jsx';
import { cancelPO, errorText } from '../../services/api.js';

/**
 * Batalkan PO (soft delete).
 * Status diubah menjadi `Cancelled` dan alasannya ditulis ke kolom W (KET);
 * baris tidak dihapus agar audit trail tetap ada.
 */
export default function CancelPoModal({ open, row, onClose, onCancelled }) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const submit = async () => {
    if (!row?.noPo) return;
    setSaving(true);
    setError(null);

    try {
      await cancelPO(row.noPo, reason.trim() || 'Dibatalkan oleh Pengguna Dashboard');
      onCancelled?.();
      onClose?.();
      setReason('');
    } catch (err) {
      setError(errorText(err, 'Gagal membatalkan PO'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={`Batalkan PO ${row?.noPo || ''}`}
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={saving}>
            Tidak jadi
          </button>
          <button type="button" className="btn btn-danger" onClick={submit} disabled={saving}>
            {saving ? 'Membatalkan…' : 'Ya, batalkan PO'}
          </button>
        </>
      }
    >
      {error && <div className="alert alert-danger py-2">{error}</div>}

      <div className="d-flex gap-2 mb-3">
        <i className="bi bi-exclamation-triangle-fill text-danger" aria-hidden="true" />
        <p className="mb-0" style={{ fontSize: '0.82rem' }}>
          PO <strong className="mono">{row?.noPo}</strong> ({row?.supplier || 'tanpa supplier'}) akan
          berubah status menjadi <strong>Cancelled</strong>.
        </p>
      </div>

      <p className="po-text-muted" style={{ fontSize: '0.75rem' }}>
        Baris data tetap tersimpan untuk audit trail, dan nilainya dikecualikan dari akumulasi aktif
        pada dashboard.
      </p>

      <label className="po-form-label" htmlFor="cancel-reason">
        Alasan pembatalan (opsional)
      </label>
      <textarea
        id="cancel-reason"
        className="form-control"
        rows={3}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Contoh: salah jumlah order / pesanan dibatalkan supplier"
      />
    </Modal>
  );
}
