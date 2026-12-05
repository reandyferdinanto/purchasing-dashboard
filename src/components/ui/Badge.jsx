/**
 * Badge status — padanan `<Tag>` AntD lama, memakai `.badge` W3Admin.
 *
 * `tone`: primary | success | warning | danger | info | dark
 * `light` (default true) memakai varian pastel `.badge-{tone}.light`
 */
export default function Badge({ tone = 'primary', children, light = true, size = 'sm', className = '' }) {
  const cls = ['badge', size ? `badge-${size}` : '', `badge-${tone}`, light ? 'light' : '', 'border-0', className]
    .filter(Boolean)
    .join(' ');
  return <span className={cls}>{children}</span>;
}
