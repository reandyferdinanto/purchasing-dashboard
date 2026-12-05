import Modal from '../ui/Modal.jsx';

/**
 * Pemilih cara memasukkan PO baru.
 *
 * Dua jalur yang sama-sama sah dan sering dipakai bergantian:
 *   1. Input manual — untuk PO yang dibuat langsung di sistem.
 *   2. Scan dokumen — untuk PO/surat jalan yang sudah ada dalam bentuk foto/PDF.
 *
 * Dialog ini sengaja hanya berisi dua pilihan besar; formulir dan pemindai
 * tinggal dipilih, bukan ditumpuk dalam satu modal panjang.
 */
const OPTIONS = [
  {
    id: 'manual',
    icon: 'bi-pencil-square',
    title: 'Input Manual',
    desc: 'Isi nomor PO, supplier, dan daftar barang lewat formulir.',
    hint: 'Cocok saat PO dibuat langsung di sini',
  },
  {
    id: 'scan',
    icon: 'bi-upc-scan',
    title: 'Scan Dokumen',
    desc: 'Unggah foto atau PDF PO / surat jalan, lalu verifikasi hasilnya.',
    hint: 'PO baru menambah baris, surat jalan memperbarui GRPO',
  },
];

export default function PoEntryChooser({ open, onClose, onPick }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" title="Tambah PO Baru">
      <p className="po-text-muted mb-3" style={{ fontSize: '0.8rem' }}>
        Pilih cara memasukkan data. Keduanya berakhir di sheet <strong>PO 2026</strong>.
      </p>

      <div className="po-choice-grid">
        {OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className="po-choice"
            onClick={() => onPick(opt.id)}
          >
            <span className="po-choice-icon" aria-hidden="true">
              <i className={`bi ${opt.icon}`} aria-hidden="true" />
            </span>
            <span className="po-choice-title">{opt.title}</span>
            <span className="po-choice-desc">{opt.desc}</span>
            <span className="po-choice-hint">{opt.hint}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
