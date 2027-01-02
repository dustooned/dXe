#!/usr/bin/env node
// The script page's promise: any line can be rewritten and nothing else moves.
//   npm run test:script
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { collect, gameFiles, problems, read, rewrite } from './lib/script-lines.mjs';

let failed = 0; let ran = 0;
const check = (name, ok, got = '') => { ran += 1; if (!ok) failed += 1; console.log(`${ok ? 'ok   ' : 'FAIL '} ${name}${ok ? '' : `  ${got}`}`); };

// Words with every character that could trip up a file. (Markup turns its own
// quote mark curly, so it gets plain words.)
const edges = (l, t) => l.text.match(/^\s*/)[0] + t.trim() + l.text.match(/\s*$/)[0]; // joins to a neighbour: kept
const tricky = (l) => edges(l, l.kind === 'html' ? `${l.text} and more & more` : `${l.text} "don't" \`you\`${l.kind === 'manuscript' ? '' : ' back\\slash'}\nnext`);
let all = 0;
for (const file of gameFiles()) {
  const src = readFileSync(file, 'utf8');
  const before = read(file, src);
  if (!before.length) continue;
  all += before.length;
  const same = rewrite(src, before.map((line) => ({ line, now: line.text })));
  const again = read(file, same);
  const changed = read(file, rewrite(src, before.map((line) => ({ line, now: tricky(line) }))));
  const bad = before.findIndex((l, i) => again[i]?.text !== l.text || changed[i]?.text !== tricky(l));
  check(`${file}: all ${before.length} lines survive a rewrite`, bad < 0 && again.length === before.length && changed.length === before.length, JSON.stringify([before[bad]?.text, again[bad]?.text, changed[bad]?.text, before.length, changed.length]));
}
const sections = collect();
const extra = 'writer-handoff/script-extra';
for (const f of readdirSync(extra)) {
  const said = execFileSync('node', ['scripts/apply-edits.mjs', `${extra}/${f}`, '--dry'], { encoding: 'utf8' });
  check(`${f}: untouched, it changes nothing, and it is up to date (npm run handoff)`, !said.trim(), said.slice(0, 300));
}
const html = readFileSync('writer-handoff/script-doc.html', 'utf8').split('<body>')[1];
const plain = html.replace(/<br>|<\/(p|h\d)>/g, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const tmp = join(mkdtempSync(join(tmpdir(), 'dx-')), 'doc.txt');
const readDoc = (text) => { writeFileSync(tmp, text); return execFileSync('node', ['scripts/apply-edits.mjs', tmp, '--doc', '--dry'], { encoding: 'utf8' }); };
check('the document, untouched, changes nothing', /^Read \d+ lines from the document\.\s*$/.test(readDoc(plain)), readDoc(plain).slice(0, 300));
check('the document, with one line typed over, changes one line', readDoc(plain.replace("you're stuck with me.", 'you’re stuck with me now.')).includes('REWRITES (1)'));
const lines = sections.flatMap((s) => s.parts.flatMap((p) => p.lines));
check('every line is on the page once', lines.length === all && new Set(lines.map((l) => l.id)).size === all, `${lines.length} of ${all}`);
const bad = lines.filter((l) => !l.locked && problems(l, l.text).stop.length);
check('no line is refused as it stands', !bad.length, JSON.stringify(bad.slice(0, 3).map((l) => [l.file, l.text, problems(l, l.text).stop])));
const stops = (text, now, extra = {}) => problems({ text, kind: 'js', ...extra }, now).stop.length > 0;
check('refuses: a broken code, an unknown feeling, a lost slot, a locked line', stops('a', '{slow}a') && stops('a', '{color:Joy}a{/color}') && stops('Hi {who}', 'Hi') && stops('a', 'b', { locked: true }) && !stops('a', '{slow}b{/slow}{pause:200}'));
console.log(failed ? `\n${failed} failed, ${ran - failed} passed` : `\nall ${ran} passed (${all} lines)`);
process.exit(failed ? 1 : 0);
