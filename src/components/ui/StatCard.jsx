/**
 * Kartu statistik — markup persis widget KPI `index-3.html` (dashboard3):
 *
 *   .card.bg-{tone}-light
 *     .card-header.p-2.border-0
 *       .d-flex.diposit-bg
 *         .icon-box.rounded-circle      (ikon)
 *         .ms-2.add-visit               (label h6 + nilai h3)
 *
 * Seluruh tampilan berasal dari style.css template; `app.css` hanya
 * menambahkan penyesuaian kecil (`.po-stat*`). Bisa dirender sebagai
 * <div> (statis) atau <button> (dipakai sebagai filter).
 */
export default function StatCard({
  label,
  value,
  note,
  icon,
  tone = 'primary',
  onClick,
  active = false,
  valueClassName = '',
  loading = false,
}) {
  const toneClass = tone === 'primary' ? 'bg-primary-light' : `bg-${tone}-light`;
  const Tag = onClick ? 'button' : 'div';

  const inner = (
    <div className="card-header p-2 border-0">
      <div className="d-flex diposit-bg align-items-center">
        {icon && (
          <div className="icon-box rounded-circle po-stat-icon" aria-hidden="true">
            {icon}
          </div>
        )}
        <div className="ms-2 add-visit min-w-0 flex-grow-1">
          <h6 className="font-w400 mb-0">{label}</h6>
          {loading ? (
            <div className="po-spinner" aria-label="Memuat" />
          ) : (
            <h3 className={`po-stat-value ${valueClassName}`.trim()}>{value}</h3>
          )}
          {note && <p className="po-stat-note mb-0">{note}</p>}
        </div>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <Tag
        type="button"
        className={`card ${toneClass} po-stat ${active ? 'is-active' : ''}`.trim()}
        onClick={onClick}
        aria-pressed={active}
      >
        {inner}
      </Tag>
    );
  }

  return <Tag className={`card ${toneClass} po-stat`.trim()}>{inner}</Tag>;
}
