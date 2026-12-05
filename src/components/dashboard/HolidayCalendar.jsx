import { useMemo, useState } from 'react';
import {
  buildMonthMatrix,
  dayName,
  formatDateID,
  formatRange,
  HOLIDAY_TYPES,
  HOLIDAY_YEARS,
  holidayMap,
  isoKey,
  longWeekends,
  monthName,
  nextHoliday,
} from '../../lib/holidays.js';

/**
 * Kalender hari libur nasional & cuti bersama.
 *
 * Bukan kalender transaksi: tujuannya menjawab "kapan vendor/ekspedisi
 * berhenti beroperasi?" — sehingga satu tanggal bisa berisi libur nasional,
 * cuti bersama, dan peringatan sekaligus, dan rangkaian libur panjang
 * ditonjolkan terpisah.
 *
 * Tanggal 2026 & 2027 berasal dari SKB 3 Menteri (lihat `lib/holidays.js`).
 */

const LEGEND = [
  { key: 'nasional', label: HOLIDAY_TYPES.nasional.label },
  { key: 'cuti', label: HOLIDAY_TYPES.cuti.label },
  { key: 'peringatan', label: HOLIDAY_TYPES.peringatan.label },
];

export default function HolidayCalendar() {
  const today = useMemo(() => new Date(), []);
  const todayKey = isoKey(today);

  const defaultYear = HOLIDAY_YEARS.includes(today.getFullYear())
    ? today.getFullYear()
    : HOLIDAY_YEARS[HOLIDAY_YEARS.length - 1];

  const [year, setYear] = useState(defaultYear);
  const [cursor, setCursor] = useState({
    year: defaultYear,
    month: today.getFullYear() === defaultYear ? today.getMonth() : 0,
  });
  const [selected, setSelected] = useState(null);

  const map = useMemo(() => holidayMap(year), [year]);
  const cells = useMemo(() => buildMonthMatrix(cursor.year, cursor.month), [cursor]);
  const runs = useMemo(() => longWeekends(year, map), [year, map]);
  const upcoming = useMemo(() => nextHoliday(today), [today]);

  // Agenda bulan aktif: hanya entri yang punya keterangan.
  const agenda = useMemo(() => {
    const out = [];
    for (const cell of cells) {
      if (!cell || cell.getMonth() !== cursor.month) continue;
      const entries = map.get(isoKey(cell));
      if (entries) out.push({ date: cell, entries });
    }
    return out;
  }, [cells, map, cursor.month]);

  const shift = (delta) => {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      if (next.getFullYear() !== year) setYear(next.getFullYear());
      return { year: next.getFullYear(), month: next.getMonth() };
    });
    setSelected(null);
  };

  const changeYear = (nextYear) => {
    setYear(nextYear);
    setCursor((prev) => ({ year: nextYear, month: prev.month }));
    setSelected(null);
  };

  const goToday = () => {
    setYear(defaultYear);
    setCursor({ year: defaultYear, month: today.getFullYear() === defaultYear ? today.getMonth() : 0 });
    setSelected(todayKey);
  };

  // Tahun data hanya tersedia untuk 2026–2027; jangan tawarkan yang kosong.
  const canPrevYear = HOLIDAY_YEARS.indexOf(year) > 0;
  const canNextYear = HOLIDAY_YEARS.indexOf(year) < HOLIDAY_YEARS.length - 1;

  return (
    <div className="po-holiday">
      <div className="po-holiday-main">
        {/* Tahun + navigasi bulan */}
        <div className="d-flex align-items-center justify-content-between gap-2 mb-2 flex-wrap">
          <div className="po-year-switch" role="group" aria-label="Pilih tahun kalender">
            <button
              type="button"
              className="po-icon-btn po-cal-nav"
              onClick={() => canPrevYear && changeYear(HOLIDAY_YEARS[HOLIDAY_YEARS.indexOf(year) - 1])}
              disabled={!canPrevYear}
              aria-label="Tahun sebelumnya"
            >
              <i className="bi bi-chevron-left" aria-hidden="true" />
            </button>
            <strong className="mono">{year}</strong>
            <button
              type="button"
              className="po-icon-btn po-cal-nav"
              onClick={() => canNextYear && changeYear(HOLIDAY_YEARS[HOLIDAY_YEARS.indexOf(year) + 1])}
              disabled={!canNextYear}
              aria-label="Tahun berikutnya"
            >
              <i className="bi bi-chevron-right" aria-hidden="true" />
            </button>
          </div>

          <div className="d-flex align-items-center gap-1">
            <button
              type="button"
              className="po-icon-btn po-cal-nav"
              onClick={() => shift(-1)}
              aria-label="Bulan sebelumnya"
            >
              <i className="bi bi-chevron-left" aria-hidden="true" />
            </button>
            <strong className="po-cal-title">{monthName(cursor.month)}</strong>
            <button
              type="button"
              className="po-icon-btn po-cal-nav"
              onClick={() => shift(1)}
              aria-label="Bulan berikutnya"
            >
              <i className="bi bi-chevron-right" aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-outline-primary btn-sm ms-1" onClick={goToday}>
              Hari ini
            </button>
          </div>
        </div>

        {/* Grid kalender */}
        <div className="po-cal" role="grid" aria-label={`Kalender libur ${monthName(cursor.month)} ${year}`}>
          {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => (
            <div key={d} className="po-cal-head" role="columnheader">
              {d}
            </div>
          ))}

          {cells.map((date, idx) => {
            if (!date) {
              return <div key={`empty-${idx}`} className="po-cal-cell is-empty" aria-hidden="true" />;
            }

            const key = isoKey(date);
            const entries = map.get(key) || [];
            const primary =
              entries.find((e) => e.type === 'nasional') ||
              entries.find((e) => e.type === 'cuti') ||
              entries[0];
            const isWeekend = date.getDay() === 0 || date.getDay() === 6;

            const classes = ['po-cal-cell'];
            if (primary) classes.push(`has-${primary.type}`);
            if (isWeekend) classes.push('is-weekend');
            if (key === todayKey) classes.push('is-today');
            if (key === selected) classes.push('is-selected');

            const label = entries.length
              ? `${date.getDate()} ${monthName(cursor.month)} ${year}: ${entries.map((e) => e.name).join(', ')}`
              : `${date.getDate()} ${monthName(cursor.month)} ${year}: hari kerja`;

            return (
              <button
                key={key}
                type="button"
                className={classes.join(' ')}
                role="gridcell"
                aria-label={label}
                aria-pressed={key === selected}
                onClick={() => setSelected(key === selected ? null : key)}
              >
                <span className="po-cal-day">{date.getDate()}</span>
                {entries.length > 0 && (
                  <>
                    <span className="po-cal-label">{entries[0].name}</span>
                    <span className="po-cal-mark" aria-hidden="true">
                      {entries.slice(0, 2).map((e) => (
                        <span key={`${e.type}-${e.name}`} className={`po-cal-flag is-${e.type}`} />
                      ))}
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {/* Legenda */}
        <div className="po-cal-legend">
          {LEGEND.map((item) => (
            <span key={item.key}>
              <span className={`po-cal-flag is-${item.key}`} aria-hidden="true" />
              {item.label}
            </span>
          ))}
        </div>
      </div>

      <div className="po-holiday-side">
        {/* Libur berikutnya */}
        {upcoming && (
          <div className="po-holiday-next">
            <span className="po-holiday-next-count mono">{upcoming.daysLeft}</span>
            <span className="min-w-0">
              <span className="po-holiday-next-label">hari lagi menuju</span>
              <strong className="po-holiday-next-name">{upcoming.name}</strong>
              <span className="po-holiday-next-date">
                {formatDateID(upcoming.date)} · {dayName(upcoming.date)}
              </span>
            </span>
          </div>
        )}

        {/* Agenda bulan aktif */}
        <div className="po-cal-detail">
          <h6 className="po-cal-agenda-title">Agenda {monthName(cursor.month)}</h6>

          {agenda.length === 0 ? (
            <p className="mb-0 po-text-muted" style={{ fontSize: '0.75rem' }}>
              Tidak ada libur nasional atau event pada bulan ini.
            </p>
          ) : (
            <ul className="po-holiday-list">
              {agenda.map(({ date, entries }) => {
                const key = isoKey(date);
                return (
                  <li key={key} className={key === selected ? 'is-active' : ''}>
                    <button type="button" className="po-holiday-row" onClick={() => setSelected(key)}>
                      <span className="po-holiday-date mono">
                        {String(date.getDate()).padStart(2, '0')}
                        <small>{dayName(date).slice(0, 3)}</small>
                      </span>
                      <span className="po-holiday-body">
                        {entries.map((e) => (
                          <span key={`${e.type}-${e.name}`} className="po-holiday-entry">
                            <span className={`po-cal-flag is-${e.type}`} aria-hidden="true" />
                            <span>{e.name}</span>
                            <span className={`po-holiday-tag is-${e.type}`}>{HOLIDAY_TYPES[e.type].short}</span>
                          </span>
                        ))}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Rangkaian libur panjang */}
        {runs.length > 0 && (
          <div className="po-cal-detail">
            <h6 className="po-cal-agenda-title">Libur panjang {year}</h6>
            <ul className="po-long-list">
              {runs.map((run) => (
                <li key={isoKey(run.start)}>
                  <span className="po-long-days mono">{run.days}h</span>
                  <span className="min-w-0">
                    <span className="po-long-range">{formatRange(run.start, run.end)}</span>
                    <span className="po-long-label">
                      {run.label}
                      {run.extra > 0 && ` +${run.extra} hari libur lain`}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
