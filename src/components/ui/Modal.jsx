import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/**
 * Modal berbasis Bootstrap 5 native (`.modal`).
 *
 * Menggantikan <Modal> AntD lama. Karena Bootstrap JS tidak kita pakai,
 * visibilitas diatur lewat class `.d-block` + backdrop manual, bukan
 * data-bs-toggle. Konsekuensi: kontrol penuh, tanpa imperatif jQuery.
 *
 * Perilaku aksesibilitas:
 *  - Escape menutup
 *  - body dikunci scroll selama terbuka
 *  - fokus awal pindah ke panel, kembali ke elemen pemanggil saat ditutup
 */
export default function Modal({ open, onClose, title, children, footer, size = 'lg', scrollable = false }) {
  const panelRef = useRef(null);
  const lastFocusedRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    lastFocusedRef.current = document.activeElement;
    document.body.classList.add('modal-open');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    // Fokus ke panel setelah render agar Escape langsung bekerja
    const timer = window.setTimeout(() => panelRef.current?.focus(), 30);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('modal-open');
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(timer);
      if (lastFocusedRef.current instanceof HTMLElement) lastFocusedRef.current.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <>
      <div className="modal-backdrop fade show" onClick={onClose} aria-hidden="true" />
      <div
        className="modal fade show d-block"
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : 'Dialog'}
        tabIndex={-1}
        ref={panelRef}
        style={{ overflowY: 'auto' }}
      >
        <div className={`modal-dialog modal-${size} modal-dialog-centered ${scrollable ? 'modal-dialog-scrollable' : ''}`.trim()}>
          <div className="modal-content">
            <div className="modal-header">
              {typeof title === 'string' ? <h5 className="modal-title">{title}</h5> : title}
              <button type="button" className="btn-close" aria-label="Tutup" onClick={onClose} />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
