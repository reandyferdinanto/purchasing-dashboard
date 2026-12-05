/**
 * Helper konverter: membaca blok hasil ekstraksi lalu menyiapkannya untuk
 * disalin ke Excel/Word atau diunduh sebagai berkas.
 *
 * Bentuk blok berasal dari backend (`universalConverterService`):
 *   { type: 'text',  lines: ['…'] }
 *   { type: 'table', headers: ['…'], rows: [['…']], cols: 3 }
 *
 * Blok dipakai apa adanya supaya urutan kop → tabel → total → catatan tidak
 * hilang. Semua fungsi di sini murni (tanpa efek samping) kecuali
 * `copyBlocks` dan `downloadBlob`, sehingga mudah diuji terpisah.
 */

import { cssToken } from './tokens.js';

/** Escape teks agar aman dimasukkan ke HTML. */
function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isTable(block) {
  return block?.type === 'table' || Array.isArray(block?.rows);
}

/** Lembar kolom tabel: header + baris, sudah dipangkas ke `cols`. */
function tableCells(block) {
  const headers = Array.isArray(block?.headers) ? block.headers : [];
  const rows = Array.isArray(block?.rows) ? block.rows : [];
  const cols = Math.max(headers.length, ...rows.map((r) => r.length), 0);
  return { headers, rows, cols };
}

/**
 * Teks polos: baris teks apa adanya, tabel diratakan dengan pemisah tab
 * (tab tetap terbaca saat ditempel ke aplikasi yang bukan spreadsheet).
 */
export function blocksToPlainText(blocks) {
  const out = [];

  for (const block of blocks || []) {
    if (!block) continue;

    if (isTable(block)) {
      const { headers, rows } = tableCells(block);
      if (headers.some((h) => String(h || '').trim() !== '')) out.push(headers.join('\t'));
      for (const row of rows) out.push(row.join('\t'));
      out.push('');
      continue;
    }

    for (const line of block.lines || []) out.push(String(line));
    out.push('');
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * TSV untuk Excel.
 *
 * Tabel menjadi baris-baris tab; blok teks tetap di kolom pertama sehingga
 * kop dokumen tidak hilang. Sel yang berisi tab/baris baru dibersihkan supaya
 * struktur kolom tidak bergeser.
 */
export function blocksToTsv(blocks) {
  const out = [];

  for (const block of blocks || []) {
    if (!block) continue;

    if (isTable(block)) {
      const { headers, rows } = tableCells(block);
      if (headers.some((h) => String(h || '').trim() !== '')) {
        out.push(headers.map((h) => cellToTsv(h)).join('\t'));
      }
      for (const row of rows) out.push(row.map((c) => cellToTsv(c)).join('\t'));
      out.push('');
      continue;
    }

    for (const line of block.lines || []) out.push(cellToTsv(line));
    out.push('');
  }

  return out.join('\r\n').replace(/(\r\n){3,}/g, '\r\n\r\n').trim();
}

function cellToTsv(value) {
  const text = String(value ?? '').replace(/\r?\n/g, ' ').replace(/\t/g, ' ').trim();
  // Angka murni dibiarkan tanpa pemisah ribuan agar Excel mengenalinya
  // sebagai numerik; teks lain dibiarkan apa adanya.
  return text;
}

/** Apakah nilai layak ditampilkan sebagai angka (rata kanan). */
export function isNumericCell(value) {
  if (typeof value === 'number') return Number.isFinite(value);
  const text = String(value ?? '').trim();
  return text !== '' && /^-?\d+(?:\.\d+)?$/.test(text);
}

/**
 * HTML untuk Word: tabel asli (bukan karakter tab), judul sebagai heading.
 * Word menempelkan HTML dengan format yang jauh lebih rapi daripada teks
 * polos, jadi ini dipakai sebagai flavor utama saat menyalin.
 *
 * Hasil tempel selalu dokumen cetak berlatar terang, sehingga warnanya dibaca
 * dari token sekali di awal dan tidak ikut tema aktif.
 */
export function blocksToHtml(blocks, title = '') {
  const parts = [];
  const line = cssToken('--po-doc-line', 'gray');
  const headBg = cssToken('--po-doc-head-bg', 'transparent');

  if (title) {
    parts.push(
      `<h2 style="font-family:Calibri,sans-serif;font-size:15pt;margin:0 0 10pt 0;">${esc(title)}</h2>`
    );
  }

  for (const block of blocks || []) {
    if (!block) continue;

    if (isTable(block)) {
      const { headers, rows, cols } = tableCells(block);
      const head = headers.length > 0 ? headers : Array.from({ length: cols }, () => '');
      const hasHeader = head.some((h) => String(h || '').trim() !== '');

      parts.push(
        '<table style="border-collapse:collapse;width:100%;font-family:Calibri,sans-serif;font-size:10pt;">'
      );

      if (hasHeader) {
        parts.push('<thead><tr>');
        for (const h of head) {
          parts.push(
            `<th style="border:1px solid ${line};background:${headBg};padding:4px 6px;text-align:left;">${esc(h)}</th>`
          );
        }
        parts.push('</tr></thead>');
      }

      parts.push('<tbody>');
      for (const row of rows) {
        parts.push('<tr>');
        for (let c = 0; c < head.length; c += 1) {
          const value = row[c] ?? '';
          const align = isNumericCell(value) ? 'right' : 'left';
          parts.push(
            `<td style="border:1px solid ${line};padding:4px 6px;text-align:${align};">${esc(value)}</td>`
          );
        }
        parts.push('</tr>');
      }
      parts.push('</tbody></table>');
      parts.push('<p style="margin:0 0 8pt 0;">&nbsp;</p>');
      continue;
    }

    for (const line of block.lines || []) {
      parts.push(
        `<p style="font-family:Calibri,sans-serif;font-size:11pt;margin:0 0 2pt 0;">${esc(line)}</p>`
      );
    }
    parts.push('<p style="margin:0 0 8pt 0;">&nbsp;</p>');
  }

  return `<div style="font-family:Calibri,sans-serif;">${parts.join('')}</div>`;
}

/** Jumlah tabel, baris, dan baris teks — dipakai untuk ringkasan di UI. */
export function blockStats(blocks) {
  let tables = 0;
  let rows = 0;
  let lines = 0;

  for (const block of blocks || []) {
    if (!block) continue;
    if (isTable(block)) {
      tables += 1;
      rows += (block.rows || []).length;
    } else {
      lines += (block.lines || []).length;
    }
  }

  return { tables, rows, lines, total: tables + lines };
}

/** Salin HTML + teks polos sekaligus agar paste masuk ke aplikasi mana pun. */
async function writeClipboard({ html, text }) {
  if (navigator.clipboard && typeof window !== 'undefined' && window.ClipboardItem) {
    try {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return true;
    } catch {
      /* ClipboardItem bisa ditolak browser tanpa izin — lanjut ke cara lama. */
    }
  }

  // Cara lama: satu div tak terlihat diseleksi lalu disalin.
  const holder = document.createElement('div');
  holder.setAttribute('contenteditable', 'true');
  holder.style.position = 'fixed';
  holder.style.left = '-9999px';
  holder.style.top = '0';
  holder.innerHTML = html;
  document.body.appendChild(holder);

  try {
    const range = document.createRange();
    range.selectNodeContents(holder);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    return document.execCommand('copy');
  } finally {
    document.body.removeChild(holder);
    window.getSelection()?.removeAllRanges();
  }
}

/**
 * Salin blok ke clipboard.
 *
 * @param {Array} blocks
 * @param {{ title?: string, flavor?: 'excel'|'word' }} options
 * @returns {Promise<{ok: boolean, message: string}>}
 */
export async function copyBlocks(blocks, { title = '', flavor = 'excel' } = {}) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return { ok: false, message: 'Belum ada isi untuk disalin.' };
  }

  const html = blocksToHtml(blocks, title);
  // Excel menerima TSV jauh lebih presisi (angka tidak jadi teks berformat),
  // sedangkan Word lebih rapi lewat tabel HTML.
  const text = flavor === 'excel' ? blocksToTsv(blocks) : blocksToPlainText(blocks);

  try {
    const ok = await writeClipboard({ html, text });
    if (!ok) {
      return {
        ok: false,
        message: 'Browser menolak akses clipboard. Gunakan tombol unduh sebagai gantinya.',
      };
    }
    return {
      ok: true,
      message:
        flavor === 'excel'
          ? 'Tersalin. Tempel di Excel dengan Ctrl+V.'
          : 'Tersalin. Tempel di Word dengan Ctrl+V.',
    };
  } catch {
    return {
      ok: false,
      message: 'Gagal menyalin ke clipboard. Gunakan tombol unduh sebagai gantinya.',
    };
  }
}

/** Unduh Blob dengan nama berkas tertentu, lalu bersihkan URL sementara. */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Beri jeda satu putaran event loop: Safari kadang membatalkan unduhan
  // bila URL dicabut pada tick yang sama.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
