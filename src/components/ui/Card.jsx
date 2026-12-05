/**
 * Kartu W3Admin.
 *
 * Markup acuan: xhtml/index-3.html `.card > .card-header > h4.card-title`
 *                + `.card-body`
 *
 * Catatan: aksi di kanan header TIDAK boleh memakai `.card-action` milik
 * template — selektor `.card-action > a` memaksa setiap tautan menjadi kotak
 * ikon 1.875rem, sehingga tombol teks jadi terpotong. Dipakai
 * `.po-card-action` (lihat app.css) yang hanya mengatur perataan.
 */
export default function Card({ title, subtitle, action, children, bodyClassName = '', className = '', footer = null }) {
  return (
    <div className={`card ${className}`.trim()}>
      {(title || action || subtitle) && (
        <div className="card-header">
          <div className="po-card-heading">
            {title && <h4 className="card-title mb-0">{title}</h4>}
            {subtitle && <p className="po-card-sub mb-0">{subtitle}</p>}
          </div>
          {action && <div className="po-card-action">{action}</div>}
        </div>
      )}
      <div className={`card-body ${bodyClassName}`.trim()}>{children}</div>
      {footer}
    </div>
  );
}
