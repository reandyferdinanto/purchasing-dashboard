#!/usr/bin/env node
/**
 * audit-ui.mjs — padanan lintas-platform dari scripts/audit-ui.ps1.
 *
 * Kenapa ada dua berkas:
 *   - `scripts/audit-ui.ps1` adalah skrip resmi dari skill ui-build-guardrails
 *     dan dipakai di mesin Windows (PowerShell sudah tersedia di sana).
 *   - Berkas ini adalah porting 1:1 ke Node karena server produksi berjalan di
 *     Ubuntu/Debian, tempat `powershell`/`pwsh` tidak terpasang. Tanpa versi
 *     ini, agen di VPS tidak bisa memverifikasi hasil kerjanya sendiri.
 *
 * Aturan, tingkat keparahan, pengecualian path, dan pesan sengaja SAMA dengan
 * versi PowerShell. Kalau salah satu diubah, ubah keduanya — kalau tidak,
 * `npm run audit:ui` di laptop dan di VPS akan memberi hasil berbeda.
 *
 * Pemakaian:
 *   npm run audit:ui              # memeriksa src/
 *   node scripts/audit-ui.mjs .   # memeriksa folder lain
 *   node scripts/audit-ui.mjs src --strict   # peringatan juga dianggap gagal
 *
 * Keluar dengan kode 1 bila ada ERROR (atau WARN saat --strict).
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, extname, sep } from 'node:path';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const target = args.find((a) => !a.startsWith('--')) || 'src';

const SRC_EXT = ['.tsx', '.jsx', '.ts', '.js', '.mjs', '.cjs', '.vue', '.svelte', '.astro'];
const STYLE_EXT = ['.css', '.scss', '.sass', '.less'];

const EXCLUDE_DIRS = new Set([
  'node_modules', '.next', 'dist', 'build', 'out', '.git',
  'coverage', '.turbo', 'storybook-static', '.vercel', '.nuxt', '.output', '.cache',
]);

/**
 * Berkas yang boleh memuat nilai warna mentah: lapisan token itu sendiri.
 * Pola ini identik dengan `$tokenPathAllow` di audit-ui.ps1.
 */
const TOKEN_PATH_ALLOW =
  /(^|[\\/])(globals?|tokens?|variables?|theme|colors?|palette|design-tokens)\.(css|scss|sass|less|ts|tsx|js|json)$|tailwind\.config\.|postcss\.config\.|components\.json$/i;

const RULES = [
  {
    id: 'raw-hex-color',
    severity: 'ERROR',
    scope: 'both',
    regex: /(?:^|[\s:,([{"'>])#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})\b/i,
    skipLine: /href\s*=\s*"#|id\s*=\s*"#|url\(|#\{|#\[|color-scheme|@media|\/\/|\/\*/,
    allowPath: TOKEN_PATH_ALLOW,
    message: 'Raw hex color - use a design token / CSS variable.',
  },
  {
    id: 'rgb-hsl-literal',
    severity: 'ERROR',
    scope: 'code',
    regex: /\b(?:rgba?|hsla?)\s*\(\s*\d/i,
    skipLine: /var\(|--|@media|\/\/|\/\*/,
    allowPath: TOKEN_PATH_ALLOW,
    message: 'Literal rgb()/hsl() in a component - use a token.',
  },
  {
    id: 'transition-all',
    severity: 'ERROR',
    scope: 'both',
    regex: /transition-all|transition:\s*all\b/,
    message: 'transition-all animate layout - list properties explicitly.',
  },
  {
    id: 'important',
    severity: 'ERROR',
    scope: 'both',
    regex: /!important/,
    message: 'Avoid !important - fix specificity or order.',
  },
  {
    id: 'lorem-ipsum',
    severity: 'ERROR',
    scope: 'both',
    regex: /lorem ipsum/i,
    message: 'Placeholder copy - write real product language.',
  },
  {
    id: 'magic-zindex',
    severity: 'ERROR',
    scope: 'both',
    regex: /z-\[[0-9]{3,}\]|z-index:\s*[0-9]{4,}/,
    message: 'Magic z-index - use z-index tokens.',
  },
  {
    id: 'arbitrary-px',
    severity: 'WARN',
    scope: 'code',
    regex: /\[[0-9]+(?:\.[0-9]+)?px\]/,
    message: 'Arbitrary px in Tailwind - snap to the spacing/type scale.',
  },
  {
    id: 'literal-white-black',
    severity: 'WARN',
    scope: 'code',
    regex: /\b(?:bg|text|border)-(?:white|black)\b/,
    message: 'Literal white/black - prefer semantic surface/foreground tokens.',
  },
  {
    id: 'ai-gradient',
    severity: 'WARN',
    scope: 'code',
    regex: /\bfrom-(?:purple|violet|indigo|fuchsia|pink)-[0-9]{3}\b/,
    message: 'Purple/blue AI-gradient look - use one accent on a neutral surface.',
  },
  {
    id: 'glass-everywhere',
    severity: 'WARN',
    scope: 'both',
    regex: /backdrop-blur|backdrop-filter/,
    message: 'Glass effect - verify it is one deliberate surface, not the default.',
  },
  {
    id: 'shadow-soup',
    severity: 'WARN',
    scope: 'code',
    regex: /\bshadow-(?:lg|xl|2xl)\b/,
    message: 'Heavy flat shadow - use the layered shadow token.',
  },
  {
    id: 'no-outline',
    severity: 'WARN',
    scope: 'both',
    regex: /outline:\s*none|outline-none/,
    skipLine: /focus-visible|focus:/,
    message: 'Outline removed - ensure a :focus-visible ring exists.',
  },
  {
    id: 'viewport-height',
    severity: 'WARN',
    scope: 'both',
    regex: /\bh-screen\b|100vh/,
    message: '100vh/h-screen - prefer min-h-dvh / 100dvh.',
  },
  {
    id: 'filler-copy',
    severity: 'WARN',
    scope: 'both',
    regex:
      /(elevate your|unlock the power|seamlessly|game[- ]changing|cutting[- ]edge|next[- ]generation|revolutioniz|take it to the next level)/i,
    message: 'Marketing filler copy - state the literal outcome.',
  },
  {
    id: 'inline-color-style',
    severity: 'WARN',
    scope: 'code',
    regex: /style=\{\{[^}]{0,80}?(?:color|background)/,
    skipLine: /var\(--/,
    message: 'Inline color style - use a token/class instead.',
  },
  {
    id: 'rounded-soup',
    severity: 'WARN',
    scope: 'code',
    regex: /\brounded-(?:2xl|3xl)\b/,
    message: 'Large radius - confirm it comes from the radius scale and nests correctly.',
  },
  {
    id: 'three-dot-ellipsis',
    severity: 'WARN',
    scope: 'both',
    regex: />[^<>]{0,40}\.\.\.[^<>]{0,20}<|label="[^"]*\.\.\."/,
    message: 'Three dots - use the ellipsis character ... .',
  },
];

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (EXCLUDE_DIRS.has(entry.name)) continue;
      walk(full, out);
    } else if (entry.isFile()) {
      const ext = extname(entry.name).toLowerCase();
      if (SRC_EXT.includes(ext) || STYLE_EXT.includes(ext)) out.push(full);
    }
  }
  return out;
}

const results = [];
const files = walk(target);

for (const file of files) {
  const rel = relative(target, file).split(sep).join('/');
  const ext = extname(file).toLowerCase();
  const isCode = SRC_EXT.includes(ext);
  const isStyle = STYLE_EXT.includes(ext);

  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    continue;
  }

  const lines = text.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw || !raw.trim()) continue;
    const line = raw.length > 400 ? raw.slice(0, 400) : raw;

    for (const rule of RULES) {
      if (rule.scope === 'code' && !isCode) continue;
      if (rule.scope === 'style' && !isStyle) continue;
      if (rule.allowPath && rule.allowPath.test(rel)) continue;
      if (rule.skipLine && rule.skipLine.test(line)) continue;
      if (rule.regex.test(line)) {
        results.push({
          severity: rule.severity,
          id: rule.id,
          file: rel,
          line: i + 1,
          message: rule.message,
          code: line.trim(),
        });
      }
    }
  }
}

const errors = results.filter((r) => r.severity === 'ERROR');
const warns = results.filter((r) => r.severity === 'WARN');

const C = process.stdout.isTTY
  ? { red: '\x1b[31m', yellow: '\x1b[33m', cyan: '\x1b[36m', green: '\x1b[32m', gray: '\x1b[90m', reset: '\x1b[0m' }
  : { red: '', yellow: '', cyan: '', green: '', gray: '', reset: '' };

console.log('');
console.log(`${C.cyan}UI Build Guardrails audit${C.reset}`);
console.log(`Root: ${target}  Files: ${files.length}`);
console.log('');

const byFile = new Map();
for (const r of results) {
  if (!byFile.has(r.file)) byFile.set(r.file, []);
  byFile.get(r.file).push(r);
}

for (const [file, rows] of [...byFile.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  console.log(file);
  for (const r of rows.sort((a, b) => a.line - b.line)) {
    const color = r.severity === 'ERROR' ? C.red : C.yellow;
    console.log(`  ${r.line}  ${color}[${r.severity}] ${r.id}${C.reset}  ${r.message}`);
    console.log(`      ${C.gray}${r.code}${C.reset}`);
  }
  console.log('');
}

const summary = `Summary: ${errors.length} error(s), ${warns.length} warning(s)`;
console.log(errors.length > 0 ? `${C.red}${summary}${C.reset}` : `${C.green}${summary}${C.reset}`);

if (errors.length > 0) process.exit(1);
if (strict && warns.length > 0) process.exit(1);
process.exit(0);
