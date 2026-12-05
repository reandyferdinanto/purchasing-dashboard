/**
 * Ringkasan hasil satu kali unggah: berkas mana yang selesai, mana yang gagal,
 * dan halaman mana yang gagal di dalam PDF. Hanya dirender setelah proses
 * selesai agar tidak menambah kebisingan saat loading.
 */
export default function ConversionReport({ report }) {
  if (!report || report.length === 0) return null;

  const done = report.filter((r) => r.status === 'done');
  const failed = report.filter((r) => r.status === 'error');
  const cancelled = report.filter((r) => r.status === 'cancelled');
  const partial = done.filter((r) => (r.pageErrors || []).length > 0);

  return (
    <div className={`po-conv-report ${failed.length || partial.length ? 'has-warning' : ''}`}>
      <div className="po-conv-report-head">
        <i
          className={`bi ${failed.length ? 'bi-exclamation-triangle' : 'bi-check2-circle'}`}
          aria-hidden="true"
        />
        <span>
          {done.length} berkas selesai
          {failed.length > 0 && ` · ${failed.length} gagal`}
          {cancelled.length > 0 && ` · ${cancelled.length} dibatalkan`}
          {partial.length > 0 && ` · ${partial.length} dengan halaman gagal`}
        </span>
      </div>
      <ul className="po-conv-report-list">
        {report.map((r) => {
          const pageErrors = r.pageErrors || [];
          const itemStatus = r.status === 'done' && pageErrors.length > 0 ? 'warn' : r.status;
          return (
            <li key={r.key} className={`po-conv-report-item is-${itemStatus}`}>
              <span className="po-conv-report-name" title={r.name}>
                {r.name}
              </span>
              <span className="po-conv-report-meta">
                {r.status === 'done' && (
                  <>
                    {r.pagesRead}/{r.pages || '?'} halaman
                    {pageErrors.length > 0 &&
                      ` · gagal hal. ${pageErrors.map((e) => e.page).join(', ')}`}
                  </>
                )}
                {r.status === 'error' &&
                  (pageErrors.length > 0
                    ? `Gagal · hal. ${pageErrors.map((e) => e.page).join(', ')}`
                    : r.error || 'Gagal')}
                {r.status === 'cancelled' && 'Dibatalkan'}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
