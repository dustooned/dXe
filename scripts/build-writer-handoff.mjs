#!/usr/bin/env node
// Builds the writer's pack from what is in the game right now:
//   writer-handoff/script-page.html   the page to read and edit everything on
//   writer-handoff/script/            copies of the manuscripts
//   writer-handoff/script-extra/      every other line, as text
// The .md guides beside them are written by hand and not touched. Edits come
// back with `npm run edits -- <file>` (scripts/apply-edits.mjs).
//
// Usage: npm run handoff
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { collect, problems } from './lib/script-lines.mjs';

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
