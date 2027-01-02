#!/usr/bin/env node
// Builds the writer's pack from what is in the game right now:
//   writer-handoff/script-page.html   the page to read and edit everything on
//   writer-handoff/script-doc.html    the same lines as one document, for Google Docs
//   writer-handoff/script/            copies of the manuscripts
//   writer-handoff/script-extra/      every other line, as text
// The .md guides beside them are written by hand and not touched. Edits come
// back with `npm run edits -- <file>` (scripts/apply-edits.mjs).
//
// Usage: npm run handoff
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CODE, collect, forDoc, problems } from './lib/script-lines.mjs';

const OUT = 'writer-handoff';
const sections = collect();
const where = (l) => [l.group, l.side, l.label].filter(Boolean).join(' > ');

// The page: the same lines and the same checks, in one file.
const data = sections.map(({ chapter, id, title, state, about, parts }) => ({
  chapter, id, title, state, about,
  parts: parts.map((p) => ({ title: p.title, lines: p.lines.map((l) => ({ id: l.id, g: l.group, s: l.side, l: l.label, text: l.text, max: l.max, kind: l.kind === 'manuscript' ? 'm' : l.kind, locked: l.locked || undefined })) })),
}));
const page = readFileSync('scripts/lib/script-page.html', 'utf8')
  .replace('/*DATA*/', () => JSON.stringify(data).replace(/</g, '\\u003c'))
  .replace('/*PROBLEMS*/', () => problems.toString().replace(/<\//g, '<\\/'));
writeFileSync(join(OUT, 'script-page.html'), page);

// The document. Each line sits under a small label ending in its code, [c75af5];
// headings start with ▸ so they can't be read back as part of a line.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const words = (s) => esc(s).replace(/ {2}/g, '&nbsp; ').replace(/^ | $/g, '&nbsp;').split('\n').join('<br>');
const codes = new Set();
const doc = [];
for (const s of sections) {
  doc.push(`<h1>▸ ${esc(s.title)}</h1><p class="label">▸ ${esc(s.about)}</p>`);
  for (const p of s.parts) {
    doc.push(`<h2>▸ ${esc(p.title)}</h2>`);
    let last = '';
    for (const l of p.lines) {
      const head = [l.group, l.side].filter(Boolean).join(' · ').replace(/\n/g, ' ');
      if (head !== last) doc.push(`<h3>▸ ${esc(head)}</h3>`);
      last = head;
      const code = l.id.slice(0, CODE);
      if (codes.has(code)) throw new Error(`two lines share the code ${code}: raise CODE in script-lines.mjs`);
      codes.add(code);
      doc.push(`<p class="label">${esc((l.label || 'Line').replace(/\n/g, ' '))}${l.locked ? ' (leave as is)' : ''} [${code}]</p><p>${words(forDoc(l))}</p>`);
    }
  }
}
writeFileSync(join(OUT, 'script-doc.html'), `<html><head><meta charset="utf-8"><style>body{font-family:Arial;font-size:11pt}p{margin:0 0 5pt}.label{font-size:7pt;color:#777777;margin:0}h1{font-size:20pt;margin:24pt 0 4pt}h2{font-size:14pt;margin:14pt 0 2pt}h3{font-size:9pt;color:#555555;margin:6pt 0 2pt}</style></head><body>
<h1>▸ Dream Xtreme script</h1>
<p>▸ Every line in the game, in playing order. To change one, type over it.</p>
<p>▸ Leave the small grey labels alone. The code at the end tells us where the line goes.</p>
<p>▸ Got a question or an idea? Highlight the line and add a comment.</p>
<p>▸ Leave {anything in curly brackets} where it is. The game fills it in.</p>
<p>▸ Never tell the player they were right or wrong. Show what the choice got them and what it cost.</p>
${doc.join('\n')}
</body></html>
`);

// The manuscripts, numbered in the order the player meets them.
mkdirSync(join(OUT, 'script'), { recursive: true });
['therapist', 'deborah', 'rwanda', 'samun', 'rick'].forEach((n, i) => copyFileSync(`src/chapters/lake-ulysses/manuscript/${n}.txt`, join(OUT, 'script', `${i + 1}-${n}.txt`)));
copyFileSync('src/chapters/flamingo-express/manuscript/fish.txt', join(OUT, 'script', '6-fish.txt'));

// Everything that isn't in a manuscript.
const extra = join(OUT, 'script-extra');
mkdirSync(extra, { recursive: true });
for (const f of readdirSync(extra)) if (/^\d+-.*\.txt$/.test(f)) rmSync(join(extra, f));
let n = 0;
for (const s of sections) {
  const parts = s.parts.map((p) => ({ ...p, lines: p.lines.filter((l) => l.kind !== 'manuscript') })).filter((p) => p.lines.length);
  if (!parts.length) continue;
  n += 1;
  const body = parts.map((p) => `# ---- ${p.title} ----\n\n${p.lines.map((l) => `## ${l.id}  ${where(l).replace(/\n/g, ' ')}${l.locked ? '  (ask before changing)' : ''}\nNOW: ${l.text}\n`).join('\n')}`);
  writeFileSync(join(extra, `${String(n).padStart(2, '0')}-${s.id}.txt`), `# ${s.title}. ${s.about}
# Change the words after NOW:. Leave the ## lines alone: they say where it goes.
# To leave a comment, add a line under it that starts with NOTE:
# Then: npm run edits -- ${OUT}/script-extra/${String(n).padStart(2, '0')}-${s.id}.txt

${body.join('\n')}`);
}
console.log(`${OUT}: ${sections.reduce((a, s) => a + s.parts.reduce((b, p) => b + p.lines.length, 0), 0)} lines in ${sections.length} sections, page ${Math.round(page.length / 1024)} kB`);
