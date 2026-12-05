import Swal from 'sweetalert2';

/**
 * Konfirmasi destruktif — pengganti `<Modal.confirm>` AntD.
 * Memakai SweetAlert2 (sudah menjadi dependency template W3Admin).
 *
 * Warna tombol dibaca dari CSS variable template supaya dialog ikut palet
 * dan tidak ada hex yang ditanam di JS.
 */
function token(name, fallback) {
  if (typeof window === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

export async function confirmAction({ title, html, confirmText = 'Ya, lanjutkan', cancelText = 'Batal', danger = false }) {
  const result = await Swal.fire({
    title,
    html,
    icon: danger ? 'warning' : 'question',
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: danger ? token('--po-danger-pastel', '') : token('--primary', ''),
    cancelButtonColor: token('--po-dark-muted', ''),
    reverseButtons: true,
    focusCancel: danger,
  });
  return result.isConfirmed;
}

/** Toast ringan untuk sukses/gagal tanpa dialog. */
export function toast(message, type = 'success') {
  return Swal.fire({
    toast: true,
    position: 'top-end',
    icon: type,
    title: message,
    showConfirmButton: false,
    timer: 2800,
    timerProgressBar: true,
  });
}
