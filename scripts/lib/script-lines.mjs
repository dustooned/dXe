// Every line of writing in the game, where it lives, and how to put a changed
// one back. Used by build-script-page.mjs (the page the writer edits) and
// apply-edits.mjs (their changes going into the game).
//
// A line's id is a hash of where it is and what it says. So once a line has
// been rewritten its old id is gone, and an edit made against old words can
// never land on new ones.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { parseAst } from 'vite';

const LU = 'src/chapters/lake-ulysses';
const FE = 'src/chapters/flamingo-express';
const PEOPLE = [['deborah', 'Deborah', 'hallway'], ['rwanda', 'Rwanda', 'alley'], ['samun', 'Samun', 'garage'], ['rick', 'Rick', 'barlot']];

// The game in playing order. Each part: a file, and optionally which top-level
// names in it. A line goes to the first part that wants it; whatever nobody
// wants turns up under "Everything else", so nothing can go missing.
//   state: placeholder (rewrite freely) | draft | close (near final)
export const SECTIONS = [
  { chapter: 'Chapter 1: Lake Ulysses', id: 'opening', title: 'Opening', state: 'close', about: 'The warning screen, IT and SO, the quote, waking up by the road.', parts: [
    ['src/scenes/noticeScene.js', null, 'Warning screen'], [`${LU}/content/it_intro.json`, null, 'IT and SO say hello'], [`${LU}/content/opening_quote.json`, null, 'The quote'], [`${LU}/content/prologue.json`, null, 'Waking up'] ] },
  { id: 'feelz-app', title: 'FEELZ app and feed', state: 'draft', about: 'The phone installs FEELZ, then the live channels. Bob Baiter’s lines are wrapped by hand to about 27 characters.', parts: [
    [`${LU}/content/feelz_install.json`, null, 'Installing FEELZ'], [`${LU}/content/bob_baiter.json`, null, 'Bob Baiter’s ad'], [`${LU}/content/feed.json`, null, 'The feed'], [`${LU}/content/feelz_launch.json`, null, 'FEELZ checks in'] ] },
  { id: 'intake', title: 'Intake questions', state: 'draft', about: 'Three questions that quietly decide the player’s type, and what the file says back. Some sentences are in pieces because one word is colored or filled in.', parts: [
    ['src/scenes/questionnaireScene.js', null, 'Questions and results'] ] },
  { id: 'therapist', title: 'The Therapist', state: 'draft', about: 'The first call, his calls during the chapter, and what he says to someone playing again.', parts: [
    [`${LU}/manuscript/therapist.txt`, null, 'The first call'], [`${LU}/content/walk_home.json`, null, 'After the call'], ['src/engine/contacts.js', /^CONTACTS\.THERAPIST|^HEALTH_LINES|^VOICEMAIL/, 'When you call him'], ['src/engine/reactions.js', /^THERAPIST/, 'How an answer sat'], [`${LU}/therapistReturn.js`, null, 'Playing again'] ] },
  ...PEOPLE.map(([key, name, room]) => ({ id: key, title: name, state: 'draft', about: `${name}, from the walk to the door to their number in your phone.`, parts: [
    [`${LU}/minigames/${key}-${room}.js`, null, 'The walk there'], [`${LU}/content/confront_${key}.json`, null, 'At the door'], [`${LU}/manuscript/${key}.txt`, null, 'The conversation'],
    ['src/engine/reactions.js', new RegExp(`^${key.toUpperCase()}`), 'How an answer sat'], ['src/engine/masks.js', new RegExp(`^LINES\\.${key.toUpperCase()}`), 'When the mask slips'], ['src/engine/contacts.js', new RegExp(`^CONTACTS\\.${key.toUpperCase()}`), 'When you call them'] ] })),
  { id: 'shared', title: 'Lines anyone can trigger', state: 'placeholder', about: 'Short lines the game adds by itself, by feeling, type, and truth or lie. They are reused everywhere, so keep them general.', parts: [
    ['src/engine/sayTone.js', null, 'Tacked onto what you say'], ['src/engine/reactions.js', null, 'How an answer sat'], ['src/ui/feelingIcons.js', null, 'A feeling in the body'], ['src/engine/masks.js', null, 'When a mask slips'], ['src/engine/unlocks.js', null, 'A new feeling'], ['src/engine/firstMarks.js', null, 'What you told FEELZ'], ['src/engine/contacts.js', null, 'Calls'] ] },
  { id: 'it-and-so', title: 'IT and SO', state: 'placeholder', about: 'The two intrusive voices. Thoughts, not speech: no quotation marks.', parts: [
    ['itPressure', 'itBlooms', 'itEmotionLean', 'itEndgame', 'itFindings', 'itSharpen', 'soRebuttals', 'sight'].map((n) => [`src/engine/${n}.js`, null, { itPressure: 'Waiting, rushing, skimming', itBlooms: 'IT, as the lake gets worse', itEmotionLean: 'IT, on your favorite feeling', itEndgame: 'Near the end', itFindings: 'IT’s notes on you', itSharpen: 'Sharper versions', soRebuttals: 'SO answers back', sight: 'When your sight goes' }[n]]) ].flat() },
  { id: 'fight-help', title: 'Battle tips and labels', state: 'draft', about: 'The Therapist’s tip calls and the small text around a conversation. ${facing} and the like are filled in by the game.', parts: [['src/scenes/dialogScene.js', null, 'During a conversation']] },
  { id: 'ending', title: 'Pastor Gabriel and the endings', state: 'draft', about: 'The baptism, the four endings, and the feed the next morning.', parts: [
    [`${LU}/content/pastor.json`, null, 'The baptism'], ['src/scenes/reckoningScene.js', null, 'On the bank'], [`${LU}/content/endings.json`, null, 'The four endings'], [`${LU}/content/feed_epilogue.json`, null, 'The next morning'], ['src/ui/feelzReport.js', null, 'FEELZ’s report on you'], ['src/ui/feelzRecord.js', null, 'The printed record'] ] },
  { chapter: 'Chapter 2: Flamingo Express (beta)', id: 'fe-opening', title: 'Opening and crash', state: 'placeholder', about: 'The beta page, the bootleg emulator, the title, and the crash that ends the demo.', parts: [
    [`${FE}/betaScene.js`, null, 'Beta page'], [`${FE}/emulatorScene.js`, null, 'Emulator'], [`${FE}/titleScene.js`, null, 'Title'], [`${FE}/crashScene.js`, null, 'The crash'] ] },
  { id: 'fe-house', title: 'The house and the yard', state: 'placeholder', about: 'Everyone talks like a small child and notices serious things. Short words, plain facts, no lesson at the end.', parts: [
    [`${FE}/world.js`, /^WORLD\.rooms\.house/, 'The house'], [`${FE}/feelzScene.js`, null, 'Packing the toys'], [`${FE}/world.js`, null, 'The yard'] ] },
  { id: 'fe-fish', title: 'The fish', state: 'placeholder', about: 'The first fight.', parts: [[`${FE}/manuscript/fish.txt`, null, 'The conversation']] },
  { id: 'fe-kid', title: 'How the girl says things', state: 'placeholder', about: 'The lines the game adds during a fight in this chapter, and the toys’ names.', parts: [['src/engine/kidVoice.js', null, 'In a fight']] },
  { chapter: 'Around the game', id: 'menus', title: 'Menus and small print', state: 'draft', about: 'Title screen, settings, the FEELZ guide, the making-of.', parts: [
    ['src/main.js', null, 'Title and menus'], ['src/chapters/registry.js', null, 'Chapter cards'], ['src/shell/hud.js', null, 'Settings and guide'], ['src/shell/historyData.js', null, 'The making of'], ['src/shell/history.js', null, 'The making of'] ] },
];
const IGNORE = /soundLab|debug|soundTuning|audio\.js|Music\.js|harmony|arrangement|sceneSequencer|tempoDirector|walkSequencer|oscilloscope|voices\.js|roam\/|lake-ulysses\/anims|characters\.js|runCode\.js|staleBuild|lib\//;
const GENERATED = /content\/(deborah|rick|rwanda|samun|therapist|fish|leitmotifs)\.json$|content\/(arrangements|stems)|characters\/|plates\.json$/;

const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 12);

// ── Manuscripts ──────────────────────────────────────────────────────────────
const SPOKEN = /^(PROMPT|SAY|REACT|WHITE REACT|LEDGER|STORY|STORYIT|STORYSO|CONNECT|CONTACT|PUSHAWAY|OPENER|CRACK|BAITFAIL|CAUGHT|LINE|HANGUP|NOTIFY|IT|SO|TRYCALL|TRYFEEL|TRYNEAR|TRYFAR|WATCH|CLASS|IF PICK \w+|IF GIFT \w+|PICK \w+)(?:\s*\[([^\]]*)\])?:\s*(.+)$/;
const NICE = { PROMPT: 'They say', SAY: 'You say', REACT: 'Then', 'WHITE REACT': 'Then (small lie)', LEDGER: 'Read back at the end', STORY: 'Their story', STORYIT: 'IT, after the story', STORYSO: 'SO, after the story', CONNECT: 'They trust you', CONTACT: 'They ask to keep in touch', PUSHAWAY: 'They send you away', OPENER: 'First look at you', CRACK: 'Their guard breaks', BAITFAIL: 'Bait that didn’t work', CAUGHT: 'They catch you', LINE: 'They say', HANGUP: 'Hanging up', NOTIFY: 'Phone notification', TRYCALL: 'Asks you to call', CLASS: 'Extra line' };
const LIMIT = { PROMPT: 155, REACT: 120, 'WHITE REACT': 120 };
const SIDE = { TRUTH: 'Truth', LIE: 'Lie', SOFT: 'Soft truth', BAIT: 'Bait (a lie pushed all the way)' };

function manuscript(file, src) {
  const out = [];
  let node = 'Around the conversation'; let side = ''; let at = 0;
  for (const raw of src.split('\n')) {
    const line = raw.replace(/\r$/, '');
    const n = line.match(/^===\s*(\S+)/);
    const s = line.match(/^--\s*(\w+)/);
    const m = line.match(SPOKEN);
    if (n) { node = n[1]; side = ''; }
    else if (s) side = SIDE[s[1]] ?? s[1];
    else if (m && !(m[1] === 'CLASS' && !m[2])) {
      const [, label, cond, words] = m;
      const text = words.trim();
      const start = at + line.length - words.length;
      out.push({ group: node, side, label: (NICE[label] ?? label.replace('IF PICK', 'If you picked').replace('IF GIFT', 'If they gave you').replace('PICK', 'If you picked')) + (cond ? ` [${cond}]` : ''), text: text.replace(/\\n/g, '\n'), max: LIMIT[label], start, end: start + text.length, kind: 'manuscript' });
    }
    at += raw.length + 1;
  }
  return out;
}

// ── Code and JSON: every string a player could read ──────────────────────────
const KEYS = /^(text|label|reply|title|name|quote|quoteBy|high|low|hint|done|status|prompt|greet|read|truth|lie|tired|foggy|Guns|Bible|Crystals|cardPrompt|ledgerEntry|tag)$/;
const SKIP_KEYS = /^(_note|_about|sprite|art|bgAnim|spriteAnim|symbolAnim|loop|sound|style|type|opener|id|who|speaker|store|record|store|range|tags|when|src|npc|class(Name)?|cls|emotion|by|plate|water|fine|status|ending|url|ext|base|motif|d|rows|map)$/;
const notProse = (v) => /\bdx-|is-[a-z]+|[<>]|monospace|Press Start|^\s*[.#][a-z-]+|^https?:|\.(svg|png|mp3|json|js|gif|webp)\b|rgba?\(|cubic-|translate|gradient\(|scale\(|steps\(|ease-in|\(orientation:|^\/|^M \$|^0 0 |^[MmLl]\d/.test(v);
const prose = (v) => /[A-Za-zÀ-ÿ]/.test(v) && /[A-Za-z’',.?!"]\s+[A-Za-z’'"{$(]/.test(v) && !notProse(v);

function strings(file, src) {
  const json = file.endsWith('.json');
  const off = json ? 1 : 0;
  const tree = parseAst(json ? `(${src}\n)` : src);
  const out = [];
  const says = {};
  const walk = (x, path, ctx) => {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) { x.forEach((y, i) => walk(y, x.length > 1 && ctx.list ? [...path, i + 1] : path, { ...ctx, list: false })); return; }
    switch (x.type) {
      case 'ImportDeclaration': case 'ThrowStatement': case 'ImportExpression': return;
      case 'VariableDeclarator': {
        const call = x.init?.type === 'CallExpression' && x.init.callee.name === 'says' && x.init.arguments[0]?.value;
        if (call) { says[x.id.name] = call; return; }
        if (x.id?.name === 'MUSIC') return;
        walk(x.init, x.id?.name ? [...path, x.id.name] : path, ctx); return;
      }
      case 'FunctionDeclaration': walk(x.body, [...path, x.id?.name ?? ''], ctx); return;
      case 'BinaryExpression': if (/^[!=]==?$/.test(x.operator)) return; break;
      case 'SwitchCase': walk(x.consequent, path, ctx); return;
      case 'ObjectExpression': {
        const who = x.properties.find((p) => /^(speaker|who|voice)$/.test(p.key?.name ?? p.key?.value))?.value?.value;
        for (const p of x.properties) {
          if (p.type === 'SpreadElement') { walk(p.argument, path, ctx); continue; }
          const k = p.key.name ?? String(p.key.value);
          if (k === 'when') continue;
          if (SKIP_KEYS.test(k) && !(p.value.type === 'ObjectExpression' || p.value.type === 'ArrayExpression') || k.startsWith('_')) continue;
          walk(p.value, [...path, k], { ...ctx, who: who ?? ctx.who, key: k });
        }
        return;
      }
      case 'ArrayExpression': walk(x.elements, path, { ...ctx, list: true }); return;
      case 'CallExpression': {
        const f = x.callee.name ?? x.callee.property?.name;
        if (/^(error|warn|log|querySelector(All)?|test|match|replace|matchMedia|getContext|toy)$/.test(f ?? '')) { if (f === 'toy') walk(x.arguments[0], [...path, 'name'], { ...ctx, key: 'name' }); return; }
        walk(x.callee, path, ctx);
        x.arguments.forEach((a) => walk(a, path, says[f] ? { ...ctx, who: says[f], key: 'text' } : ctx));
        return;
      }
    }
    let text = null; let exprs = []; let inner = true;
    if (x.type === 'Literal' && typeof x.value === 'string') text = x.value;
    if (x.type === 'TemplateLiteral') {
      // The writer sees ${name}; the code behind it goes back in untouched.
      const used = new Set();
      exprs = x.expressions.map((e, i) => {
        const code = src.slice(e.start - off, e.end - off);
        let name = /^[\w.]+$/.test(code) ? code.split('.').pop() : `part${i + 1}`;
        if (used.has(name)) name += i + 1;
        used.add(name);
        return { token: '${' + name + '}', code: '${' + code + '}' };
      });
      if (!notProse(x.quasis.map((q) => q.value.cooked).join(' '))) text = x.quasis.map((q, i) => q.value.cooked + (exprs[i]?.token ?? '')).join('');
    }
    if (x.type === 'TemplateLiteral' || text !== null) {
      // Words between tags, in markup written out in the code.
      const bits = x.type === 'TemplateLiteral' ? x.quasis.map((q) => [q.start - off, src.slice(q.start - off, q.end - off)]) : [[x.start - off + 1, src.slice(x.start - off + 1, x.end - off - 1)]];
      if (bits.some(([, raw]) => /<\/?[a-z]/.test(raw))) {
        for (const [from, raw] of bits) for (const m of raw.matchAll(/>([^<>{}]*[A-Za-z]{2}[^<>{}]*)</g)) {
          const inner = m[1].trim();
          const start = from + m.index + 1 + m[1].indexOf(inner);
          if (/\\/.test(inner)) continue;
          out.push({ path, text: inner.replace(/\s*\n\s*/g, ' ').replace(/&amp;/g, '&'), quote: x.type === 'TemplateLiteral' ? '`' : src[x.start - off], start, end: start + inner.length, kind: 'html' });
        }
        text = null;
      }
    }
    if (text !== null) {
      const keyed = KEYS.test(ctx.key ?? '') && (json || says[ctx.who] || ctx.who || file.includes('/chapters/') || file.endsWith('kidVoice.js'));
      const plain = x.type === 'TemplateLiteral' ? x.quasis.map((q) => q.value.cooked).join('x') : text;
      if (/[A-Za-z]{2}|^[A-Z]$/.test(plain.replace(/x/g, '')) && !notProse(plain) && (keyed || prose(plain))) {
        if (x.type === 'TemplateLiteral') inner = false;
        out.push({ path, who: ctx.who, key: ctx.key, text, exprs, quote: x.type === 'TemplateLiteral' ? '`' : src[x.start - off], start: x.start - off, end: x.end - off, kind: json ? 'json' : 'js' });
      }
      if (x.type === 'TemplateLiteral' && inner) walk(x.expressions, path, ctx);
      return;
    }
    if (x.type === 'TemplateLiteral') { walk(x.expressions, path, ctx); return; }
    for (const k in x) if (k !== 'type') walk(x[k], path, ctx);
  };
  walk(tree, [], {});
  return out;
}

// beats.3.text.Guns -> group "Beat 3", label "Guns"
const human = (k) => (typeof k === 'number' ? String(k) : k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase()).toLowerCase().replace(/^./, (c) => c.toUpperCase()).replace(/^Beats$/, 'Screen'));
function label(line) {
  const path = line.path.filter((k) => !/^(mount|(render|create|show|build|append|open|init|on)[A-Z]\w*|load|update|draw|render)$/.test(k) && !/-01$/.test(k) && !/^(text|lines|WORLD|rooms|CONTACTS|LINES|THERAPIST|DEBORAH|RWANDA|SAMUN|RICK|ROOMS|interactive)$/.test(k));
  const last = [...path];
  const cut = Math.max(1, last.length - 2);
  const group = last.slice(0, cut).map(human).join(' · ');
  const rest = last.slice(cut).map(human).join(' · ');
  return { group: group || 'On screen', side: '', label: [line.who ? String(line.who).toUpperCase() : '', rest].filter(Boolean).join(' · ') };
}

// Other code compares the player's answer with these exact words.
const LOCKED = [/feelz_install\.json$/, /feelz_launch\.json$/];
const isLocked = (file, l) => l.key === 'label' && LOCKED.some((r) => r.test(file));
const limit = (file, l) => (/confront_/.test(file) && l.key === 'label' ? 44 : file.endsWith('world.js') ? (l.who === 'NARRATOR' ? 130 : 84) : undefined);

// How much of a line's id the document shows.
export const CODE = 6;
// In the document ${name} shows as {name}: Google Docs takes $...$ for a formula.
export const forDoc = (line) => line.text.replace(/\$\{/g, '{');
export const fromDoc = (line, now) => (line.exprs ?? []).reduce((s, { token }) => s.replaceAll(token.slice(1), token), now);

export const gameFiles = () => execFileSync('git', ['ls-files', '-co', '--exclude-standard', 'src'], { encoding: 'utf8' }).trim().split('\n')
  .filter((f) => /\.(js|json)$|manuscript\/.*\.txt$/.test(f) && !IGNORE.test(f) && !GENERATED.test(f));

// Every line in one file, in order.
export function read(file, src) {
  const found = file.endsWith('.txt') ? manuscript(file, src) : strings(file, src).map((l) => ({ ...l, ...label(l), max: limit(file, l), locked: isLocked(file, l) }));
  const seen = new Map();
  for (const l of found) {
    const key = `${file}|${l.path?.filter((k) => typeof k !== 'number').join('.') ?? l.group + l.side + l.label}|${l.text}`;
    const nth = (seen.get(key) ?? 0) + 1;
    seen.set(key, nth);
    l.id = hash(nth > 1 ? `${key}|${nth}` : key);
    l.file = file;
  }
  return found;
}

// → [{ chapter, id, title, state, about, parts: [{ title, file, lines }] }]
export function collect() {
  const files = gameFiles();
  const pool = new Map();
  for (const file of files) pool.set(file, read(file, readFileSync(file, 'utf8')));
  const take = (file, want) => {
    const all = pool.get(file);
    if (!all) throw new Error(`script-lines: ${file} is in SECTIONS but not in the game`);
    const mine = all.filter((l) => !want || want.test(l.path?.join('.') ?? ''));
    pool.set(file, all.filter((l) => !mine.includes(l)));
    return mine;
  };
  // Parts with a filter choose first, whatever section they're in.
  const taken = new Map();
  for (const pass of [true, false]) for (const s of SECTIONS) for (const p of s.parts) if (!!p[1] === pass) taken.set(p, take(p[0], p[1]));
  const sections = SECTIONS.map((s) => ({ ...s, parts: s.parts.map((p) => ({ title: p[2], file: p[0], lines: taken.get(p) })).filter((p) => p.lines.length) }));
  const rest = [...pool].filter(([, l]) => l.length).map(([file, lines]) => ({ title: file.split('/').pop().replace(/\.\w+$/, ''), file, lines }));
  if (rest.length) sections.push({ id: 'everything-else', title: 'Everything else', state: 'draft', about: 'Buttons and labels that don’t belong to one scene.', parts: rest });
  return sections;
}

// What's wrong with a new version of a line. `stop` can't go in as it is.
export function problems(line, now) {
  const stop = []; const look = [];
  if (!now.trim()) stop.push('it is empty');
  for (const code of ['color', 'slow', 'fast']) {
    const open = (now.match(new RegExp(`\\{${code}[:}]`, 'g')) ?? []).length; const shut = (now.match(new RegExp(`\\{/${code}\\}`, 'g')) ?? []).length;
    if (open !== shut) stop.push(`{${code}} is opened ${open} times and closed ${shut}`);
  }
  for (const bad of now.match(/\{color:(?!(Happy|Trust|Fear|Surprise|Sadness|Disgust|Anger|Anxiety)\})[^}]*\}/g) ?? []) stop.push(`${bad} is not one of the eight feelings`);
  // Parts the game fills in or listens for: ${...}, {who}, {cue:lake}, {mark:lake}.
  const slots = (s) => (s.match(/\$\{[^}]*\}|\{(?!slow\}|fast\})[a-z]\w*\}|\{(cue|mark):[^}]*\}/gi) ?? []).sort();
  for (const gone of slots(line.text).filter((x) => !slots(now).includes(x))) stop.push(`${gone} is missing, and the game needs it`);
  for (const odd of slots(now).filter((x) => !slots(line.text).includes(x))) stop.push(`${odd} is new, and the game won’t know it`);
  if (line.locked) stop.push('the game checks for these exact words, so changing them needs code');
  if (line.max && now.replace(/\{[^}]*\}/g, '').length > line.max) look.push(`longer than the ${line.max} characters that fit`);
  if (/^["“]/.test(line.text) && !/["“]/.test(now)) look.push('the old line was in quotation marks and this one is not');
  return { stop, look };
}

function encode(line, now) {
  // Spaces at the ends join a line to its neighbour: they stay as they were.
  now = line.text.match(/^\s*/)[0] + now.trim() + line.text.match(/\s*$/)[0];
  if (line.kind === 'manuscript') return now.trim().replace(/\r?\n/g, '\\n');
  if (line.kind === 'html') return now.trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\\/g, '').replace(/\$\{/g, '$ {').replaceAll(line.quote, { '`': '’', "'": '’', '"': '”' }[line.quote]).replace(/\n/g, ' ');
  if (line.kind === 'json') return JSON.stringify(now);
  const q = line.quote;
  const plain = (t) => t.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replaceAll(q, `\\${q}`);
  const s = q === '`' ? now.split(/(\$\{[^}]*\})/).map((t) => line.exprs.find((e) => e.token === t)?.code ?? plain(t).replace(/\$\{/g, '\\${')).join('') : plain(now);
  return q + s + q;
}

// A file with some of its lines changed. Last one first, so positions stay true.
export const rewrite = (src, changes) => [...changes].sort((a, b) => b.line.start - a.line.start)
  .reduce((s, { line, now }) => s.slice(0, line.start) + encode(line, now) + s.slice(line.end), src);

export function write(changes) {
  const files = [...new Set(changes.map((c) => c.line.file))];
  for (const file of files) writeFileSync(file, rewrite(readFileSync(file, 'utf8'), changes.filter((c) => c.line.file === file)));
  return files;
}
