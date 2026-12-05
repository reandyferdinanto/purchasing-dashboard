/**
 * Fixture data untuk mock API dev.
 *
 * Bentuk respons meniru apa adanya dari `bot-po-whatsapp/src/services/sheetsService.js`
 * (row = satu item material, header PO diulang pada setiap baris). Dipakai
 * hanya untuk mengembangkan UI tanpa token Google.
 */

const SUPPLIERS = [
  'PT Buana Logam Perkasa',
  'CV Sinar Teknik Abadi',
  'PT Mitra Teknik Sejahtera',
  'UD Jaya Makmur Teknik',
  'PT Prima Industri Nusantara',
  'CV Karya Bersama Logam',
  'PT Global Parts Indonesia',
  'PT Anugerah Teknik Mandiri',
];

const MATERIALS = [
  { kode: 'RM00088', nama: 'Pipa Besi Galvanis 3/4 inch x 6 M' },
  { kode: 'RM00355', nama: 'Hex Nipples 1/2 inch Stainless 304' },
  { kode: 'RM00356', nama: 'Elbow 90 Derajat 1/2 inch Kuningan' },
  { kode: 'RM00412', nama: 'Flange Plat Baja 4 inch PN16' },
  { kode: 'RM00501', nama: 'Baut Hex M12 x 60 mm Grade 8.8' },
  { kode: 'RM00602', nama: 'Gasket Klingrit 3 mm Lembaran' },
  { kode: 'OT00355', nama: 'Oli Hidrolik Shell Tellus S2 46 (20 L)' },
  { kode: 'OT00410', nama: 'Bearing SKF 6205-2RS' },
  { kode: 'ST00102', nama: 'Elektroda Las E6013 2.6 mm' },
  { kode: 'ST00204', nama: 'Mata Gerinda Potong 4 inch' },
  { kode: 'FG00120', nama: 'Selang Fleksibel 1 inch x 1 M' },
  { kode: 'TO00045', nama: 'Kunci Pas Ring 8-24 mm Set' },
];

/** 12 PO dengan sebaran bulan, status, dan kelengkapan dokumen berbeda. */
const POS = [
  { noPo: '2600101', status: 'Close', date: '06/01/2026', supplier: 0, quotation: 'QT-2026-0011', grpo: 'GR-880011', lastGrpoDate: '12/01/2026', tglInvoice: '15/01/2026', tglBayar: '22/01/2026', noInvoice: 'INV/BLP/2026/0114', ttd: 'Sudah', em: 'Sent', doNum: 'DO-2026-0341', fktInv: 'FK-0341' },
  { noPo: '2600102', status: 'Close', date: '21/01/2026', supplier: 1, quotation: 'QT-2026-0018', grpo: 'GR-880044', lastGrpoDate: '29/01/2026', tglInvoice: '02/02/2026', tglBayar: '10/02/2026', noInvoice: 'INV/STA/2026/0201', ttd: 'Sudah', em: 'Sent', doNum: 'DO-2026-0367', fktInv: 'FK-0367' },
  { noPo: '2600103', status: 'Close', date: '09/02/2026', supplier: 2, quotation: 'QT-2026-0031', grpo: 'GR-880102', lastGrpoDate: '17/02/2026', tglInvoice: '20/02/2026', tglBayar: '27/02/2026', noInvoice: 'INV/MTS/2026/0220', ttd: 'Sudah', em: 'Sent', doNum: 'DO-2026-0402', fktInv: 'FK-0402' },
  { noPo: '2600104', status: 'Cancelled', date: '18/02/2026', supplier: 3, quotation: 'QT-2026-0044', grpo: '', lastGrpoDate: '', tglInvoice: '', tglBayar: '', noInvoice: '', ttd: 'Sudah', em: 'Sent', doNum: '', fktInv: '', ket: 'Dibatalkan supplier — stok habis' },
  { noPo: '2600105', status: 'Close', date: '05/03/2026', supplier: 0, quotation: 'QT-2026-0057', grpo: 'GR-880214', lastGrpoDate: '13/03/2026', tglInvoice: '18/03/2026', tglBayar: '25/03/2026', noInvoice: 'INV/BLP/2026/0318', ttd: 'Sudah', em: 'Sent', doNum: 'DO-2026-0455', fktInv: 'FK-0455' },
  { noPo: '2600106', status: 'Pending', date: '27/03/2026', supplier: 4, quotation: 'QT-2026-0069', grpo: '', lastGrpoDate: '', tglInvoice: '', tglBayar: '', noInvoice: '', ttd: '', em: 'Sent', doNum: '', fktInv: '', ket: 'Menunggu persetujuan P Adhis' },
  { noPo: '2600107', status: 'Close', date: '14/04/2026', supplier: 5, quotation: 'QT-2026-0081', grpo: 'GR-880388', lastGrpoDate: '22/04/2026', tglInvoice: '27/04/2026', tglBayar: '04/05/2026', noInvoice: 'INV/KBL/2026/0427', ttd: 'Sudah', em: 'Sent', doNum: 'DO-2026-0512', fktInv: 'FK-0512' },
  { noPo: '2600108', status: 'Open', date: '02/06/2026', supplier: 6, quotation: 'QT-2026-0104', grpo: 'GR-880451', lastGrpoDate: '11/06/2026', tglInvoice: '', tglBayar: '', noInvoice: '', ttd: 'Sudah', em: 'Done', doNum: 'DO-2026-0601', fktInv: 'FK-0601' },
  { noPo: '2600109', status: 'Open', date: '17/06/2026', supplier: 7, quotation: 'QT-2026-0118', grpo: '', lastGrpoDate: '', tglInvoice: '', tglBayar: '', noInvoice: '', ttd: 'Sudah', em: 'Sent', doNum: '', fktInv: '' },
  { noPo: '2600110', status: 'Open', date: '08/09/2026', supplier: 1, quotation: 'QT-2026-0133', grpo: '', lastGrpoDate: '', tglInvoice: '', tglBayar: '', noInvoice: '', ttd: '', em: '', doNum: '', fktInv: '' },
  { noPo: '2600111', status: 'Open', date: '22/10/2026', supplier: 2, quotation: 'QT-2026-0147', grpo: '', lastGrpoDate: '', tglInvoice: '', tglBayar: '', noInvoice: '', ttd: '', em: '', doNum: '', fktInv: '' },
  { noPo: '2600112', status: 'Pending', date: '01/12/2026', supplier: 4, quotation: 'QT-2026-0161', grpo: '', lastGrpoDate: '', tglInvoice: '', tglBayar: '', noInvoice: '', ttd: '', em: '', doNum: '', fktInv: '', ket: 'Revisi qty dari produksi' },
];

/** Item per PO: pasangan indeks material + qty + harga. */
const ITEMS = {
  '2600101': [[0, 40, 285000], [4, 600, 4250], [7, 12, 198000]],
  '2600102': [[1, 150, 27500], [2, 150, 31000]],
  '2600103': [[5, 20, 156000], [3, 6, 1240000]],
  '2600104': [[8, 25, 62000]],
  '2600105': [[9, 200, 8500], [4, 400, 4250], [10, 18, 187000]],
  '2600106': [[11, 4, 745000]],
  '2600107': [[6, 24, 412000], [9, 150, 8500]],
  '2600108': [[1, 200, 27500], [2, 120, 31000], [5, 10, 156000]],
  '2600109': [[0, 60, 291000], [7, 20, 203000]],
  '2600110': [[3, 8, 1295000], [5, 15, 158000]],
  '2600111': [[6, 30, 418000], [8, 40, 64500]],
  '2600112': [[11, 6, 752000], [9, 300, 8700]],
};

function itemsFor(noPo) {
  return ITEMS[noPo] || [];
}

/** Bangun `rows` — satu entri per item, header PO diulang seperti backend. */
function buildRows() {
  const rows = [];
  let rowIndex = 2;

  for (const po of POS) {
    const supplier = SUPPLIERS[po.supplier];
    const items = itemsFor(po.noPo);
    const list = items.length > 0 ? items : [[0, 0, 0]];

    list.forEach(([matIdx, qty, price], i) => {
      const mat = MATERIALS[matIdx] || { kode: '', nama: '' };
      const discount = po.noPo === '2600107' && i === 0 ? 0.05 : 0;
      const ppn = Math.round(qty * price * (1 - discount) * 0.11);
      const total = Math.round(qty * price * (1 - discount) + ppn);

      rows.push({
        rowIndex,
        no: String(rows.length + 1),
        status: po.status,
        date: po.date,
        noPo: po.noPo,
        supplier,
        quotation: po.quotation,
        kode: mat.kode,
        nama: mat.nama,
        qty,
        ttd: po.ttd,
        em: po.em,
        doNum: po.doNum,
        fktInv: po.fktInv,
        priceUnit: price,
        discount,
        ppn,
        total,
        grpo: po.grpo,
        lastGrpoDate: po.lastGrpoDate,
        tglBayar: po.tglBayar,
        tglInvoice: po.tglInvoice,
        noInvoice: po.noInvoice,
        ket: po.ket || '',
      });

      rowIndex += 1;
    });
  }

  return rows;
}

function buildStats(rows) {
  const map = new Map();
  for (const r of rows) if (!map.has(r.noPo)) map.set(r.noPo, r.status);

  let active = 0;
  let cancelled = 0;
  for (const r of rows) {
    if (String(r.status).toLowerCase().startsWith('cancel')) cancelled += Number(r.total || 0);
    else active += Number(r.total || 0);
  }

  const count = (prefix) => [...map.values()].filter((s) => String(s).toLowerCase().startsWith(prefix)).length;

  return {
    totalRows: rows.length,
    totalPOs: map.size,
    totalActiveSum: active,
    countOpen: count('open'),
    countClose: count('clos'),
    countPending: count('pend'),
    countCancelled: count('cancel'),
    totalCancelledSum: cancelled,
    spreadsheetId: '15n9joeQAoic8FvP5V_-bChqjHKjFeMG0WGHzQ4xHGPk',
    syncedAt: new Date().toISOString(),
    kursUsd: KURS,
  };
}

const KURS = {
  currency: 'USD',
  name: 'Dolar Amerika Serikat',
  tanggal: '04 Desember 2026',
  kursTengah: '18.431',
  kursTengahNum: 18431,
  kursJual: '18.523,15',
  kursJualNum: 18523.15,
  kursBeli: '18.338,85',
  kursBeliNum: 18338.85,
  trend: 'up',
  trendText: 'Kurs tengah naik Rp28 dibanding tanggal sebelumnya',
  selisih: '28',
  selisihNum: 28,
  source: 'https://datacenter.ortax.org/ortax/kursbi/list',
  scrapedAt: new Date().toISOString(),
  isLive: true,
  fromCache: false,
};

const KURS_HISTORY = Array.from({ length: 14 }, (_, i) => {
  const d = new Date(2026, 11, 4);
  d.setDate(d.getDate() - i);
  const base = 18403 + Math.round(Math.sin(i / 2.1) * 42) + i * 2;
  return {
    currency: 'USD',
    name: 'Dolar Amerika Serikat',
    kursTengah: String(base).replace(/\B(?=(\d{3})+(?!\d))/g, '.'),
    kursTengahNum: base,
    kursJual: String(base + 92).replace(/\B(?=(\d{3})+(?!\d))/g, '.'),
    kursJualNum: base + 92,
    kursBeli: String(base - 92).replace(/\B(?=(\d{3})+(?!\d))/g, '.'),
    kursBeliNum: base - 92,
    trend: 'up',
    selisih: '28',
    tanggal: `${String(d.getDate()).padStart(2, '0')} Desember 2026`,
    source: KURS.source,
    createdAt: d.toISOString(),
  };
});

export const fixtures = {
  rows: buildRows(),
  stats: buildStats(buildRows()),
  kurs: KURS,
  kursHistory: KURS_HISTORY,
  materials: MATERIALS,
};
