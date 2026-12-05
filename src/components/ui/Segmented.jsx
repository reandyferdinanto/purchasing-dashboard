/**
 * Segmented filter — dipakai toolbar tabel (status PO, pipeline GRPO).
 * Markup: `.po-seg > button` dengan state `.is-active`.
 */
export default function Segmented({ options, value, onChange, ariaLabel }) {
  return (
    <div className="po-seg" role="group" aria-label={ariaLabel}>
      {options.map((opt) => {
        const key = typeof opt === 'string' ? opt : opt.value;
        const label = typeof opt === 'string' ? opt : opt.label;
        const count = typeof opt === 'string' ? undefined : opt.count;
        const active = value === key;
        return (
          <button
            key={key}
            type="button"
            className={active ? 'is-active' : ''}
            aria-pressed={active}
            onClick={() => onChange(key)}
          >
            {label}
            {count !== undefined && count !== null && <span className="po-seg-count">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
