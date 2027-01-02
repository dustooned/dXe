#!/usr/bin/env node
// Puts the writer's edits into the game.
//   npm run edits -- <file>          do it
//   npm run edits -- <file> --dry    only say what would happen
//   npm run edits -- <file> --doc    it's the script document, saved as plain text
// <file> is what "Copy my changes" on the script page gives, or the page's
// saved edits as JSON ([{ id, now, note }], or one { id, data } per line).
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { CODE, collect, forDoc, fromDoc, problems, write } from './lib/script-lines.mjs';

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
// The document back from Google Docs or Word: a label ending in [code], then the
// words, up to the next label or ▸ heading. Word processors curl quotes and join
// dots by themselves, so a line that differs only in that hasn't changed.
function parseDoc(text) {
  const byCode = new Map([...lines.values()].map((l) => [l.id.slice(0, CODE), l]));
  const straight = (t) => t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/\u00a0/g, ' ');
  const flat = (t) => straight(t).split('\n').map((x) => x.trim()).filter(Boolean).join('\n');
  const curly = new Map();
  for (const l of lines.values()) curly.set(l.file, (curly.get(l.file) ?? 0) + (l.text.match(/[“”‘’]/g)?.length ?? 0) - (l.text.match(/["']/g)?.length ?? 0));
  const found = []; let at = null;
  for (const raw of text.replace(/^\ufeff/, '').replace(/\r/g, '').replace(/[\v\u2028]/g, '\n').split('\n')) {
    const code = raw.match(new RegExp(`\\[([0-9a-f]{${CODE}})\\]\\s*$`))?.[1];
    if (code) { at = { code, words: [] }; found.push(at); } else if (/^\s*▸/.test(raw)) at = null; else at?.words.push(raw);
  }
  const seen = new Set(found.map((f) => f.code));
  const lost = [...byCode.keys()].filter((c) => !seen.has(c));
  console.log(`Read ${found.length} lines from the document.${lost.length ? ` ${lost.length} labels are missing or new since it was made: those lines stay as they are. Check the line above each: ${lost.slice(0, 10).join(', ')}` : ''}`);
  return found.flatMap(({ code, words }) => {
    const line = byCode.get(code);
    const at = words.findIndex((w) => /^\s*NOTE:/.test(w));
    const note = at < 0 ? undefined : words.splice(at).join('\n').replace(/^\s*NOTE:\s*/, '').trim();
    let now = words.join('\n').replace(/\u00a0/g, ' ').split('\n').map((x) => x.trim()).join('\n').replace(/\n{2,}/g, '\n').trim();
    if (line && flat(now) === flat(forDoc(line))) now = undefined;
    else if (line && curly.get(line.file) <= 0) now = now.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
    if (line?.text.includes('...')) now = now?.replace(/…/g, '...');
    if (line && now != null) now = fromDoc(line, now);
    return now == null && !note ? [] : [{ id: line?.id ?? code, now, note }];
  });
}

const go = []; const held = []; const look = []; const notes = []; const gone = [];
for (const e of (flags.includes('--doc') ? parseDoc : parseEdits)(readFileSync(file, 'utf8'))) {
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
