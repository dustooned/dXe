#!/usr/bin/env node
// Puts the writer's edits into the game.
//   npm run edits -- <file>          do it
//   npm run edits -- <file> --dry    only say what would happen
// <file> is what "Copy my changes" on the script page gives, or the page's
// saved edits as JSON ([{ id, now, note }], or one { id, data } per line).
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { collect, problems, write } from './lib/script-lines.mjs';

const [file, ...flags] = process.argv.slice(2);
if (!file) { console.error('npm run edits -- <file> [--dry]'); process.exit(1); }

export function parseEdits(text) {
  const t = text.trim();
  if (/^[[{]/.test(t)) {
    let rows;
    try { rows = [].concat(JSON.parse(t)).flatMap((r) => r.documents ?? r.docs ?? r); } catch { rows = t.split('\n').filter((l) => l.trim().startsWith('{')).map((l) => JSON.parse(l)); }
    return rows.map((r) => ({ ...(r.data ?? r), id: r.data?.id ?? r.id })).filter((r) => r.id && (r.now != null || r.note));
  }
  // ## id  where / WAS: ... / NOW: ... / NOTE: ...
  return t.replace(/\r/g, '').replace(/^# ---- .*$/gm, '').split(/^## /m).slice(1).map((block) => {
    const id = block.match(/^\S+/)[0];
    const part = (k) => block.match(new RegExp(`^${k}: ?([\\s\\S]*?)(?=^(?:WAS|NOW|NOTE): ?|(?![\\s\\S]))`, 'm'))?.[1].trim();
    return { id, old: part('WAS'), now: part('NOW'), note: part('NOTE') };
  });
}

const lines = new Map(collect().flatMap((s) => s.parts.flatMap((p) => p.lines.map((l) => [l.id, { ...l, where: `${s.title} > ${p.title} > ${[l.group, l.side, l.label].filter(Boolean).join(' > ')}` }]))));
const go = []; const held = []; const look = []; const notes = []; const gone = [];
for (const e of parseEdits(readFileSync(file, 'utf8'))) {
  const line = lines.get(e.id);
  if (e.note) notes.push({ ...e, line });
  if (e.now == null) continue;
  if (!line) { gone.push(e); continue; }
  if (e.now.trim() === line.text.trim()) continue;
  const p = problems(line, e.now);
  if (p.stop.length) { held.push({ e, line, why: p.stop }); continue; }
  if (p.look.length) look.push({ e, line, why: p.look });
  go.push({ line, now: e.now });
}
const show = (title, list, f) => { if (list.length) console.log(`\n${title} (${list.length})\n${list.map(f).join('\n')}`); };
const q = (t) => String(t ?? '').replace(/\n/g, ' / ');
show('REWRITES', go, ({ line, now }) => `- ${line.where}\n    was: ${q(line.text)}\n    now: ${q(now)}\n    in:  ${line.file}`);
show('GOING IN, BUT LOOK', look, ({ e, line, why }) => `- ${e.id} ${line.where}: ${why.join('; ')}`);
show('HELD BACK, not put in', held, ({ e, line, why }) => `- ${e.id} ${line.where}: ${why.join('; ')}\n    now: ${q(e.now)}`);
show('ALREADY CHANGED since they wrote this, not put in', gone, (e) => `- ${e.id}\n    was: ${q(e.old)}\n    now: ${q(e.now)}`);
show('NOTES to act on', notes, ({ id, note, line }) => `- ${id} ${line ? `${line.where}\n    line: ${q(line.text)}\n    in:   ${line.file}` : ''}\n    note: ${q(note)}`);
if (flags.includes('--dry') || !go.length) process.exit(0);

const files = write(go);
if (files.some((f) => f.endsWith('.txt'))) execFileSync('node', ['scripts/build-content.mjs'], { stdio: 'inherit' });
execFileSync('node', ['scripts/build-writer-handoff.mjs'], { stdio: 'inherit' });
console.log(`\n${go.length} put in, ${files.length} files. Next: npm run test:script, test:engine and test:roam, then read the change over.`);
