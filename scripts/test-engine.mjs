// Engine rules: plain-node checks for the game math (no browser).
//   npm run test:engine
// Covers the stat soft cap, rest after an encounter, the lie fog on Wi-Fi,
// epilogue direction, contacts (moods, fog, voicemail), the lake haze, and a
// whole-chapter sweep that every path through the content resolves.
import fs from 'fs';
import { KEYS as LOOP_KEYS } from '../src/ui/stopMotion.js';
import { resolveCard, resolveGatedNode, softStep, restAfter, LIE_FOG } from '../src/engine/cardEngine.js';
import { getEndingKey, getEpilogueLine } from '../src/engine/endingEngine.js';
import { CONTACTS, callFor, voicemailFor, therapistReachable, FOG_WIFI } from '../src/engine/contacts.js';
import { WHEEL_RATIOS, feelingPair } from '../src/shell/harmony.js';
import { hazeFor } from '../src/engine/lake.js';
import { moodFor, withClassMoods, effortCost } from '../src/engine/loadout.js';
import { frameAt, durationOf } from '../src/ui/characterAnimator.js';
import { registerCharacterArt, characterArt, restArt, missingStates, idleGapMs, IDLE_GAP_MS, hatFor, hatForContext, HAT_RULES, THERAPIST_HATS, STATE_NAMES, TUTORIAL_HATS, tutorialHatForBeat } from '../src/engine/characters.js';
import { buildReckoningDeck, resolveReckoningCard } from '../src/engine/reckoning.js';
import { wearsMask, unmaskCause, maskLine, hasMaskLines, maskShowing, MASK_BEAT } from '../src/engine/masks.js';
import { bandFor, featherFor, washAt, signalNoise, bendAt, rowLost, rollFor, MAX_BEND, SETTLE_MS, WASH_MS } from '../src/ui/portraitGlitch.js';
import { GIFTS, GIFT_LINES, giftLine, giftTagText, waitingFeelings } from '../src/engine/unlocks.js';
import { sightOf, SIGHT_LINES } from '../src/engine/sight.js';
import { TRINKETS, carriedLineOf } from '../src/ui/carriedLine.js';
import { hasDelivery, buildDelivery, previewDelivery, previewText, hasAilment, tooTired, WHITE_BUDGET, BAIT_MIN_BARS } from '../src/engine/delivery.js';

// A stand-in localStorage for the save checks below.
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { saveCheckpoint, loadCheckpoint, clearCheckpoint } = await import('../src/shell/save.js');

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) passed++;
  else { failed++; console.log(`FAIL  ${name}${detail ? `  (${detail})` : ''}`); }
}

const base = { integrity: 5, trust: 5, stability: 5, lucidity: 5, truthDebt: 0, ledger: [], bonds: {}, loadout: 'Guns' };

// Soft cap: full steps inside 3..7, half speed further out, never past 0..10.
check('soft: inside band', softStep(5, 2) === 7);
check('soft: past 7 costs double', softStep(7, 2) === 8, softStep(7, 2));
check('soft: +1 at 7 holds', softStep(7, 1) === 7);
check('soft: back toward middle is free', softStep(9, -2) === 7);
check('soft: -1 at 3 holds', softStep(3, -1) === 3);
check('soft: clamps', softStep(9, 20) <= 10 && softStep(1, -20) >= 0);

// Rest after an encounter: connected +2 (soft), otherwise up to +1 toward 5, never down.
check('rest: walk', restAfter({ stability: 2 }).stability === 3);
check('rest: walk stops at 5', restAfter({ stability: 4 }).stability === 5);
check('rest: never down', restAfter({ stability: 8 }).stability === 8);
check('rest: connected', restAfter({ stability: 2 }, { connected: true }).stability === 4);
check('rest: connected past 5', restAfter({ stability: 6 }, { connected: true }).stability > 6);

// Lie fog: a lie with no authored lucidity costs LIE_FOG; not in the tutorial; authored wins.
const node = { id: 'n', swipes: { lie: { effects: { trust: 1 } }, truth: { effects: {} } } };
check('fog: lie fogs', resolveCard(base, node, 'lie', null).patch.lucidity === 5 + LIE_FOG);
check('fog: tutorial exempt', resolveCard(base, node, 'lie', null, { fog: false }).patch.lucidity === undefined);
check('fog: truth untouched', resolveCard(base, node, 'truth', null).patch.lucidity === undefined);
const authored = { id: 'n', swipes: { lie: { effects: { lucidity: 2 } } } };
check('fog: authored wins', resolveCard(base, authored, 'lie', null).patch.lucidity === 7);
const full = { ...base, truthDebt: 10 };
const pastFull = resolveCard(full, node, 'lie', null).patch;
check('full lake: a lie still costs Wi-Fi and clock', pastFull.lucidity === 3 && pastFull.integrity === 4, JSON.stringify(pastFull));
check('full lake: tutorial exempt', resolveCard(full, node, 'lie', null, { fog: false }).patch.integrity === undefined);

// Endings and epilogue direction.
check('ending tiers', ['CLEAN_CUT', 'FUNCTIONAL_MASK', 'COLLAPSE', 'LIVING_LIE'].join() === [0, 4, 6, 10].map(getEndingKey).join());
const endings = JSON.parse(fs.readFileSync('src/chapters/lake-ulysses/content/endings.json', 'utf8'));
for (const [stat, line] of Object.entries(endings.epilogues)) {
  check(`epilogue ${stat} has high and low`, typeof line === 'object' && line.high && line.low);
}
check('epilogue: honest gets high', getEpilogueLine({ ...base, integrity: 10 }, endings.epilogues) === endings.epilogues.integrity.high);
check('epilogue: low Wi-Fi gets low', getEpilogueLine({ ...base, lucidity: 0 }, endings.epilogues) === endings.epilogues.lucidity.low);

// Contacts: every contact words all 8 moods, has a foggy line; fog follows Wi-Fi.
const MOODS = ['Happy', 'Trust', 'Fear', 'Surprise', 'Sadness', 'Disgust', 'Anger', 'Anxiety'];
for (const [key, c] of Object.entries(CONTACTS)) {
  check(`contact ${key} moods`, MOODS.every((m) => typeof c.moods?.[m] === 'string' && c.moods[m].length > 0));
  check(`contact ${key} foggy`, typeof c.foggy === 'string');
}
const clear = callFor('DEBORAH', { state: { ...base, lucidity: FOG_WIFI }, currentName: 'Rick', currentKey: 'RICK', mood: 'Anger' });
const foggy = callFor('DEBORAH', { state: { ...base, lucidity: FOG_WIFI - 1 }, currentName: 'Rick', currentKey: 'RICK', mood: 'Anger' });
check('call clear at Wi-Fi 4', !clear.fogged && clear.lines[1].includes('{color:'));
check('call fogged under 4', foggy.fogged && !foggy.lines[1].includes('{color:') && foggy.lines.includes(CONTACTS.DEBORAH.foggy));
check('therapist gate', therapistReachable({ trust: 4, lucidity: 4 }) && !therapistReachable({ trust: 3, lucidity: 9 }));
check('voicemail: bars', voicemailFor({ trust: 2, lucidity: 9 })[0].includes('bars'));
check('voicemail: Wi-Fi', voicemailFor({ trust: 9, lucidity: 2 })[0].includes('Wi-Fi'));
check('voicemail: both', voicemailFor({ trust: 2, lucidity: 2 })[0].includes('not available'));
const tLow = callFor('THERAPIST', { state: { ...base, trust: 4 }, currentName: 'Rick', currentKey: 'RICK', mood: 'Anger' });
check('therapist warns at bars 4', /bars|Signal/.test(tLow.lines.join(' ')));

// The Therapist explains the little screen on the first call only.
const first = callFor('THERAPIST', { state: { ...base }, currentName: 'Rick', currentKey: 'RICK', mood: 'Anger' });
const again = callFor('THERAPIST', { state: { ...base, scopeExplained: true }, currentName: 'Rick', currentKey: 'RICK', mood: 'Anger' });
check('therapist explains once', first.explained && first.lines.some((l) => l.includes('tone_unison')) && !again.explained && !again.lines.some((l) => l.includes('tone_')));
check('explain science line', typeof CONTACTS.THERAPIST.explain.all === 'string');

// Checkpoint: a run's scene and whole state survive a round trip; an ending clears it.
check('checkpoint empty at first', loadCheckpoint('lake-ulysses') === null);
const state = { ...base, truthDebt: 4, choices: { deborah_01: 'lie' }, unlocked: ['Trust'] };
check('checkpoint saves', saveCheckpoint({ chapterId: 'lake-ulysses', sceneId: 'rwanda', state }));
const cp = loadCheckpoint('lake-ulysses');
check('checkpoint loads scene and state', cp?.sceneId === 'rwanda' && cp.state.truthDebt === 4 && cp.state.choices.deborah_01 === 'lie' && cp.state.unlocked[0] === 'Trust');
clearCheckpoint('lake-ulysses');
check('checkpoint clears', loadCheckpoint('lake-ulysses') === null);
mem.set('dreamxtreme:checkpoint', '{not json');
check('checkpoint survives junk', loadCheckpoint('lake-ulysses') === null);

// Lake haze: none when clean, full at the bottom, monotonic.
check('haze range', hazeFor(0) === 0 && hazeFor(10) === 1 && hazeFor(5) > hazeFor(3));

// Whole chapter: random runs through every NPC must never hit a missing node,
// every edge must lead somewhere real, and Rick's shut-down stays reachable.
const dir = 'src/chapters/lake-ulysses/content/';
const npcs = ['therapist', 'deborah', 'rwanda', 'samun', 'rick'].map((n) => JSON.parse(fs.readFileSync(dir + n + '.json', 'utf8')));
let broken = 0;
for (const npc of npcs) {
  for (const n of Object.values(npc.nodes)) {
    for (const [side, e] of Object.entries(n.swipes)) {
      if (e.nextNodeId && !npc.nodes[e.nextNodeId]) { broken++; console.log(`  ${npc.npc} ${n.id}.${side} -> missing ${e.nextNodeId}`); }
    }
    if (n.gate && !npc.nodes[n.gate.elseNodeId]) { broken++; console.log(`  ${npc.npc} ${n.id} gate -> missing ${n.gate.elseNodeId}`); }
  }
}
check('every edge and gate leads to a node', broken === 0, `${broken} broken`);
let shut = 0;
let bad = 0;
for (let r = 0; r < 5000; r++) {
  let s = { ...base };
  npcs.forEach((npc, i) => {
    let id = Object.keys(npc.nodes)[0];
    let steps = 0;
    while (id && steps++ < 20) {
      id = resolveGatedNode(id, npc, s);
      if (id?.includes('shut_down')) shut++;
      const n = npc.nodes[id];
      if (!n) { bad++; break; }
      const res = resolveCard(s, n, Math.random() < 0.5 ? 'truth' : 'lie', null, { fog: i > 0 });
      s = { ...s, ...res.patch };
      for (const k of ['integrity', 'trust', 'stability', 'lucidity', 'truthDebt']) if (s[k] < 0 || s[k] > 10 || !Number.isInteger(s[k])) bad++;
      id = res.edge.nextNodeId;
    }
    if (i > 0) s = { ...s, ...restAfter(s, { connected: Math.random() < 0.4 }) };
  });
}
check('random runs stay in range and resolve', bad === 0, `${bad} problems`);
check("Rick's shut-down still reachable", shut > 0, `${shut}/5000`);

// ── The Reckoning: partial confession, gentle double-down ──
{
  const ledger = [4, 6, 17].map((d, i) => ({ npc: 'X', ledgerText: 't' + i, tags: [], debtDelta: d }));
  const run = (start, choices) => {
    const deck = buildReckoningDeck(ledger, 3, start);
    let st = { truthDebt: start };
    deck.forEach((c, i) => { st = { ...st, ...resolveReckoningCard(st, c, choices[i]).patch }; });
    return st.truthDebt;
  };
  const C = ['confess', 'confess', 'confess'];
  const D = ['doubleDown', 'doubleDown', 'doubleDown'];
  check('a full lake cannot be confessed clean', run(10, C) >= 4, 'got ' + run(10, C));
  check('a shallow lake can still go clean', run(3, C) <= 2, 'got ' + run(3, C));
  check('confessing never adds, doubling never clears', run(6, C) <= 6 && run(6, D) >= 6);
  check('three double-downs add a little, not everything', run(2, D) <= 8, 'got ' + run(2, D));
  check('one confession clears at most 3', buildReckoningDeck(ledger, 3, 10).every((c) => c.clears >= 1 && c.clears <= 3));
  check('double-down adds 1 or 2', buildReckoningDeck(ledger, 3, 10).every((c) => c.adds === 1 || c.adds === 2));
  check('mixed choices land between the extremes', run(6, ['confess', 'doubleDown', 'confess']) > run(6, C) && run(6, ['confess', 'doubleDown', 'confess']) < run(6, D));
  check('lake stays in range', run(10, D) === 10 && run(0, C) === 0);
  // A long ledger: the newest four stand alone, every older lie shares a fifth card that names them.
  const long = Array.from({ length: 9 }, (_, i) => ({ npc: 'X', ledgerText: 'lie' + i, tags: [], debtDelta: 2 }));
  const deep = buildReckoningDeck(long, undefined, 10);
  check('a long ledger makes 5 cards, newest first', deep.length === 5 && deep[0].ledgerText === 'lie8' && deep[3].ledgerText === 'lie5');
  check('the fifth card names every older lie', ['lie0', 'lie1', 'lie2', 'lie3', 'lie4'].every((t) => deep[4].ledgerText.includes(t)));
  check('a short ledger keeps a card per lie', buildReckoningDeck(long.slice(0, 5), undefined, 10).length === 5 && buildReckoningDeck(long.slice(0, 2), undefined, 4).length === 2);
  let deepSt = { truthDebt: 10 };
  deep.forEach((c) => { deepSt = { ...deepSt, ...resolveReckoningCard(deepSt, c, 'confess').patch }; });
  check('a deep-lie run still cannot be confessed clean', deepSt.truthDebt >= 4, 'got ' + deepSt.truthDebt);
}

// ── The Therapist's tutorial: every mechanic step exists for each class and for no class ──
{
  const thr = JSON.parse(fs.readFileSync('src/chapters/lake-ulysses/content/therapist.json', 'utf8'));
  const applies = (b, cls) => !(b.when?.class && b.when.class !== cls) && !(b.when?.noClass && ['Guns', 'Bible', 'Crystals'].includes(cls));
  // Phase 11: the call teaches the app only (battery, his contact); the
  // little screen, masks and the lie trade are taught in the rounds.
  const mechanic = (b) => ['trycall'].includes(b.kind) || (b.kind === 'line' && /Practical stuff|calling me while/.test(b.text ?? ''));
  for (const cls of ['Guns', 'Bible', 'Crystals', undefined]) {
    const beats = thr.outro.filter((b) => mechanic(b) && applies(b, cls));
    check('tutorial: one try-call and two mechanic lines for ' + (cls ?? 'no class'), beats.filter((b) => b.kind === 'trycall').length === 1 && beats.filter((b) => b.kind === 'line').length === 2);
  }
  check('tutorial: the call is short (no exercise, no watch-outs, no lie trade)', !thr.outro.some((b) => b.kind === 'tryfeel' || b.watch || /Also\. Tell someone/.test(b.text ?? '')));
  const edges = Object.values(thr.nodes).flatMap((n) => Object.values(n.swipes ?? {})).filter((e) => e.reactByClass);
  check('tutorial: the meter and lake reactions have all three class versions', edges.length === 4 && edges.every((e) => ['Guns', 'Bible', 'Crystals'].every((c) => e.reactByClass[c])));
}


// ── Kin / foe moods, the room color code and the secret openers ──
{
  const C = 'src/chapters/lake-ulysses/';
  const deb = JSON.parse(fs.readFileSync(C + 'content/deborah.json', 'utf8'));
  check('kin/foe: MOOD [Bible] replaces MOOD for Bible only', moodFor(deb.nodes.deborah_01, 'Bible') === 'Fear' && moodFor(deb.nodes.deborah_01, 'Guns') === 'Sadness');
  check('kin/foe: withClassMoods resolves every node and leaves the source alone', withClassMoods(deb, 'Crystals').nodes.deborah_01_secret.mood === 'Surprise' && deb.nodes.deborah_01_secret.mood === 'Sadness');
  const ROOM = { deborah: 'deborah-hallway', rwanda: 'rwanda-alley', samun: 'samun-garage', rick: 'rick-barlot' };
  const CLS = ['Guns', 'Bible', 'Crystals'];
  const HELD = { Guns: ['Anger', 'Fear', 'Sadness'], Bible: ['Anxiety', 'Disgust', 'Fear'], Crystals: ['Happy', 'Anxiety', 'Surprise'] };
  for (const [key, room] of Object.entries(ROOM)) {
    const npc = JSON.parse(fs.readFileSync(C + `content/${key}.json`, 'utf8'));
    const conf = JSON.parse(fs.readFileSync(C + `content/confront_${key}.json`, 'utf8'));
    const secret = npc.nodes[key + '_01_secret'];
    check(`${key}: has a class, and a secret opener with a line for each class`, CLS.includes(npc.npcClass) && !!secret && CLS.every((c) => secret.byClass?.[c]));
    check(`${key}: the secret opener glows (GLOW: yes)`, secret?.glow === true);
    check(`${key}: every class holds the secret opener's first feeling`, CLS.every((c) => HELD[c].includes(moodFor(secret, c))));
    check(`${key}: every class holds the first feeling of at least one plain opener`, CLS.every((c) => ['_01', '_01_soft', '_01_hard'].some((x) => HELD[c].includes(moodFor(npc.nodes[key + x], c)))));
    const opts = conf.beats.flatMap((b) => b.interactive?.options ?? []);
    const so = opts.find((o) => o.secret);
    check(`${key}: the confrontation offers the secret, labelled for each class, after a secret beat`, so?.opener === key + '_01_secret' && CLS.every((c) => so.label[c]) && conf.beats.some((b) => b.secret && CLS.every((c) => b.text[c])));
    for (const kind of ['lie', 'fake']) {
      const n = npc.nodes[`${key}_01_${kind}`];
      check(`${key}: ${kind} opener glows and every class holds its first feeling`, n?.glow === true && CLS.every((c) => HELD[c].includes(moodFor(n, c))));
    }
    const white = opts.find((o) => o.whenFogged);
    const fake = opts.find((o) => o.fake);
    check(`${key}: fogged confrontation offers a priced white lie and a bluffed restore`, white?.opener === key + '_01_lie' && white.lie?.effects?.trust === 2 && white.lie.debtDelta > 0 && !!white.lie.ledgerEntry && fake?.opener === key + '_01_fake' && fake.lie?.debtDelta > 0 && JSON.stringify(fake.label) === JSON.stringify(so.label));
    check(`${key}: every opener the confrontation names exists`, opts.every((o) => npc.nodes[o.opener]));
    // The room module (read as text: it lazy-loads in the browser): each
    // object names an opener, one class restores it, and each class's
    // caption colors the feeling that opener really meets for that class.
    const src = fs.readFileSync(C + `minigames/${room}.js`, 'utf8');
    const spots = src.split(/opener: '/).slice(1).map((chunk) => ({
      opener: chunk.slice(0, chunk.indexOf("'")),
      by: chunk.match(/by: '(\w+)'/)?.[1],
      color: Object.fromEntries(CLS.map((c) => [c, chunk.match(new RegExp(c + String.raw`:\s+['"][^\n]*?\{color:(\w+)\}`))?.[1]])),
    }));
    check(`${key}: three objects, one per opener, one restore per class`, spots.length === 3 && new Set(spots.map((x) => x.opener)).size === 3 && CLS.every((c) => spots.filter((x) => x.by === c).length === 1));
    const off = spots.flatMap((x) => CLS.filter((c) => x.color[c] !== moodFor(npc.nodes[x.opener], c)).map((c) => `${x.opener}/${c}: ${x.color[c]} vs ${moodFor(npc.nodes[x.opener], c)}`));
    check(`${key}: each caption's colored word is the feeling its opener meets for that class` + (off.length ? ` (${off.join('; ')})` : ''), !off.length);
  }
}

// ── Effort: committing to a feeling your class isn't used to costs battery ──
{
  check('effort: own feelings and Trust are free', effortCost('Anger', 'Guns') === 0 && effortCost('Trust', 'Bible') === 0);
  check('effort: only a gift that clashes with one of yours costs, and only until you are used to it', effortCost('Surprise', 'Guns') === 0 && effortCost('Happy', 'Guns') === 1 && effortCost('Sadness', 'Crystals') === 1 && effortCost('Anger', 'Bible') === 1 && effortCost('Fear', 'Crystals') === 0 && effortCost('Happy', 'Guns', { Happy: 1 }) === 0);
  const node = { id: 'x', swipes: { truth: { effects: {}, debtDelta: 0, nextNodeId: null } } };
  const st = { integrity: 5, trust: 5, stability: 5, lucidity: 5, truthDebt: 0, ledger: [], loadout: 'Guns' };
  check('effort: charged on the swipe, not in the tutorial', resolveCard(st, node, 'truth', 'Happy').patch.stability === 4 && resolveCard(st, node, 'truth', 'Anger').patch.stability === undefined && resolveCard(st, node, 'truth', 'Happy', { fog: false }).patch.stability === undefined);
}

// ── Standard character art: states, fallbacks, hats, and files on disk ──
{
  const dir = 'src/chapters/lake-ulysses/characters/';
  registerCharacterArt(Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => [f, JSON.parse(fs.readFileSync(dir + f, 'utf8'))])));
  const idle = characterArt('THERAPIST', 'idle');
  const talk = characterArt('THERAPIST', 'talk');
  check('characters: the Therapist has an idle still and a 3-frame talk loop', idle?.kind === 'still' && talk?.kind === 'anim' && talk.frames === 3 && talk.fps === 10);
  check('characters: an undrawn state falls back to idle, an NPC with no art to nothing', characterArt('THERAPIST', 'feel_anger')?.url === idle.url && characterArt('NOBODY', 'idle') === null);
  check('characters: a hat swaps his idle and his talk loop', characterArt('THERAPIST', 'idle', { hat: 'fez' }).url.endsWith('fez_3.png') && characterArt('THERAPIST', 'talk', { hat: 'top' }).base.endsWith('top_talk/top_talk_'));
  check('characters: the standard list has idle, talk, 8 talk_ + 8 wait_ feelings, 5 reactions, connect, pushaway, 5 trauma beats', STATE_NAMES.length === 2 + 8 + 8 + 5 + 2 + 5 && missingStates('therapist').length === STATE_NAMES.length - 2 && missingStates('nobody').length === STATE_NAMES.length);
  const rest = restArt('THERAPIST');
  check('characters: the rest face is the drawn idle still (mouth shut: neutral_3, never the open-mouth _1), and a hat keeps that rule', rest.kind === 'still' && rest.url.endsWith('neutral_3.png') && restArt('THERAPIST', { hat: 'top' }).url.endsWith('top_3.png') && restArt('NOBODY') === null);
  check('characters: pieces say which file they are, so a fallback can be told from the real thing', characterArt('THERAPIST', 'wait_anger').key === 'neutral_3' && characterArt('THERAPIST', 'react_hit').key === 'neutral_3' && talk.key === 'neutral_talk');
  // Deborah (a still + a talk loop) and Samun (a looping idle, no talk loop yet): placeholders on the standard
  const dIdle = characterArt('DEBORAH', 'idle');
  const dTalk = characterArt('DEBORAH', 'talk');
  const dir0 = 'public/assets/lake-ulysses/characters/deborah/';
  check('characters: Deborah has a shut-mouth idle still and a 3-frame talk loop, and her rest face is the still', dIdle?.kind === 'still' && dTalk?.kind === 'anim' && dTalk.frames === 3 && restArt('DEBORAH').url === dIdle.url && missingStates('deborah').length === STATE_NAMES.length - 2);
  check('characters: Deborah talk loop starts on her rest pose (frame 0 is the idle picture), so the mouth is shut until she speaks', Buffer.compare(fs.readFileSync(dir0 + 'talk/talk_0000.png'), fs.readFileSync(dir0 + 'idle.png')) === 0);
  const rIdle = characterArt('RWANDA', 'idle');
  const rTalk = characterArt('RWANDA', 'talk');
  check('characters: Rwanda has a shut-mouth idle still and a 4-frame talk loop, and her rest face is the still', rIdle?.kind === 'still' && rTalk?.kind === 'anim' && rTalk.frames === 4 && restArt('RWANDA').url === rIdle.url && missingStates('rwanda').length === STATE_NAMES.length - 2);
  check('characters: Rick has a 3-frame talk loop only, and rests on its first frame', characterArt('RICK', 'talk')?.frames === 3 && restArt('RICK').kind === 'frame' && restArt('RICK').frame === 0 && missingStates('rick').length === STATE_NAMES.length - 1);
  const sIdle = characterArt('SAMUN', 'idle');
  const sRest = restArt('SAMUN');
  check('characters: Samun idle is a 9-frame loop; he rests on its first frame and the portrait plays it now and then (cycle)', sIdle.kind === 'anim' && sIdle.frames === 9 && sRest.cycle === true && sRest.kind === 'anim' && restArt('DEBORAH').cycle === undefined && restArt('THERAPIST').cycle === undefined);
  check('characters: with no talk loop drawn, speaking falls back to his idle (the mouth never moves), and a talk loop is never taken for a rest cycle', characterArt('SAMUN', 'talk').key === 'idle' && missingStates('samun').length === STATE_NAMES.length - 1 && restArt('DEBORAH', {}).kind === 'still');
  registerCharacterArt({ t: { npc: 'testy', art: { idle: { frames: 3, delays: [100, 300, 100] }, talk: { frames: 3, fps: 10 } } } });
  check('characters: a piece with its own frame timings keeps them (delays), an even one stays an fps', JSON.stringify(characterArt('testy', 'idle').delays) === '[100,300,100]' && characterArt('testy', 'talk').delays === undefined);
  check('characters: a looping idle waits 2.5 to 6.5 seconds between plays, never in step', idleGapMs(() => 0) === IDLE_GAP_MS[0] && idleGapMs(() => 1) === IDLE_GAP_MS[1] && idleGapMs(() => 0.5) === 4500 && IDLE_GAP_MS[0] >= 2000);
  // Chapter plates (scripts/import-chapter-plates.mjs): every frame on disk, a delay per frame
  const plates = JSON.parse(fs.readFileSync('src/chapters/lake-ulysses/plates.json', 'utf8'));
  const plateProblems = [];
  for (const [npc, p] of Object.entries(plates)) {
    if (p.delays.length !== p.frames || p.delays.some((d) => !(d > 0))) plateProblems.push(npc + ' delays');
    for (let i = 0; i < p.frames; i++) if (!fs.existsSync(`public/assets/lake-ulysses/plates/${npc}/${npc}_${String(i).padStart(4, '0')}.png`)) plateProblems.push(`${npc} frame ${i}`);
  }
  check('plates: the artist\'s chapter plates (Deborah, Samun) have every frame on disk and a delay for each' + (plateProblems.length ? ` (${plateProblems.join(', ')})` : ''), !plateProblems.length && !!plates.deborah && !!plates.samun);
  // Frame timing: exact, from the clock, with uneven delays (Deborah's plate: 80/150/80 ms)
  const bulb = { frames: 3, delays: [80, 150, 80] };
  const at = (t, loop) => frameAt(bulb, t, loop).frame;
  check('animation: uneven delays land on the right frame (0 until 80, 1 until 230, 2 until 310)', [0, 79, 80, 229, 230, 309].map((t) => at(t, true)).join() === '0,0,1,1,2,2');
  check('animation: a loop wraps at its total (310 ms), a one-shot holds the last frame and is done only after it', at(310, true) === 0 && at(400, true) === 1 && frameAt(bulb, 309, false).done === false && frameAt(bulb, 310, false).done === true && frameAt(bulb, 999, false).frame === 2);
  check('animation: even fps is 100 ms a frame, and the duration adds up', frameAt({ frames: 3, fps: 10 }, 199, true).frame === 1 && frameAt({ frames: 3, fps: 10 }, 200, true).frame === 2 && durationOf(bulb) === 310 && durationOf({ frames: 3, fps: 10 }) === 300);
  // The tutorial establishes the gag: every hat shows up, tied to what he is explaining
  const thr0 = JSON.parse(fs.readFileSync('src/chapters/lake-ulysses/content/therapist.json', 'utf8'));
  const used = new Set([...Object.values(TUTORIAL_HATS.marks), ...Object.values(TUTORIAL_HATS.nodes), ...Object.values(TUTORIAL_HATS.reactions), ...Object.values(TUTORIAL_HATS.outroKinds), ...TUTORIAL_HATS.outroText.map(([, h]) => h), ...Object.values(TUTORIAL_HATS.watch)].filter(Boolean));
  check('tutorial hats: all 8 hats appear in his tutorial, and only real ones', THERAPIST_HATS.every((h) => used.has(h)) && [...used].every((h) => THERAPIST_HATS.includes(h)));
  const outroHats = thr0.outro.filter((b) => !b.when || b.when.class === 'Guns').map((b) => tutorialHatForBeat(b)).filter((h) => h !== undefined);
  check('tutorial hats: his actual lines pick them (homework, practical stuff, the try-call, two of me)', thr0.outro.some((b) => /homework/.test(b.text ?? '') && tutorialHatForBeat(b) === 'top') && thr0.outro.some((b) => /Practical stuff/.test(b.text ?? '') && tutorialHatForBeat(b) === 'old_man') && thr0.outro.some((b) => b.kind === 'trycall' && tutorialHatForBeat(b) === 'fez') && thr0.outro.some((b) => /calling me while/.test(b.text ?? '') && tutorialHatForBeat(b) === 'jester') && outroHats.length >= 4);
  check('tutorial hats: every cue he fires on the meters page has a hat, and the page ends bare', Object.keys(TUTORIAL_HATS.marks).every((m) => thr0.nodes.therapist_01.swipes.truth.npcReaction.includes(`{mark:${m}}`)) && TUTORIAL_HATS.marks.allmeters === null);
  const mid = { truthDebt: 4, stability: 5, lucidity: 5, trust: 5, lieStreak: 0 };
  check('hats: every rule uses a real hat, and every hat has a moment', HAT_RULES.every((r) => THERAPIST_HATS.includes(r.hat) && r.why) && THERAPIST_HATS.every((h) => HAT_RULES.some((r) => r.hat === h)));
  check('hats: voicemail is a siesta, a mask is a jester, a new friend a fez, a dirty lake a detective', hatForContext({ ...mid, kind: 'voicemail' }).hat === 'sombrero' && hatForContext({ ...mid, kind: 'mask' }).hat === 'jester' && hatForContext({ ...mid, kind: 'friend' }).hat === 'fez' && hatForContext({ ...mid, kind: 'call', truthDebt: 7 }).hat === 'pork_pie');
  check('hats: how you left the lake picks his repeat-playthrough hat', ['CLEAN_CUT', 'FUNCTIONAL_MASK', 'COLLAPSE', 'LIVING_LIE'].map((e) => hatForContext({ kind: 'return', ending: e }).hat).join() === 'top,derby,old_man,pork_pie');
  check('hats: never the same hat twice in a row, and bare-headed when nothing fits', hatForContext({ ...mid, kind: 'mask', last: 'jester' }).hat !== 'jester' && hatForContext({ ...mid, kind: 'call' }).hat === null);
  check('hats: low battery is an old man, a fog is a sombrero, low Bars is a bunny, a clean lake in dress', hatForContext({ ...mid, kind: 'call', stability: 1 }).hat === 'old_man' && hatForContext({ ...mid, kind: 'call', lucidity: 2 }).hat === 'sombrero' && hatForContext({ ...mid, kind: 'call', trust: 2 }).hat === 'bunny' && hatForContext({ ...mid, kind: 'call', truthDebt: 1 }).hat === 'top');
  check('characters: hatFor always picks a real hat', [0, 1, 7, 8, 123, -4].every((n) => THERAPIST_HATS.includes(hatFor(n))));
  let missingFiles = [];
  for (const f of fs.readdirSync(dir)) {
    const m = JSON.parse(fs.readFileSync(dir + f, 'utf8'));
    for (const [k, v] of Object.entries(m.art)) {
      const base = `public/assets/lake-ulysses/characters/${m.npc}/`;
      if (v.frames > 1) { for (let i = 0; i < v.frames; i++) if (!fs.existsSync(`${base}${k}/${k}_${String(i).padStart(4, '0')}.png`)) missingFiles.push(k + i); }
      else if (!fs.existsSync(`${base}${k}.png`)) missingFiles.push(k);
    }
  }
  check('characters: every piece in every manifest exists on disk' + (missingFiles.length ? ` (${missingFiles.join(', ')})` : ''), !missingFiles.length);
}

// ── The delivery spectrum (Phase 11): four ways to say it, every round ──
{
  const sam = JSON.parse(fs.readFileSync('src/chapters/lake-ulysses/content/samun.json', 'utf8'));
  const n1 = sam.nodes.samun_01;
  const st = { integrity: 5, stability: 5, lucidity: 5, trust: 5, truthDebt: 2, ledger: [], loadout: 'Guns', emotionCounts: {} };
  check('delivery: every Samun node has soft, white and bait, and he has a guard, cracks and bounce lines', Object.values(sam.nodes).every(hasDelivery) && Object.values(sam.nodes).every((n) => n.delivery.white) && sam.guard === 6 && Object.keys(sam.crack).length === 3 && sam.baitFail.length >= 2);
  check('delivery: Deborah and Rwanda have it on every node, with a guard, cracks and bounce lines', ['deborah', 'rwanda'].every((f) => { const c = JSON.parse(fs.readFileSync(`src/chapters/lake-ulysses/content/${f}.json`, 'utf8')); return Object.values(c.nodes).every(hasDelivery) && c.guard === 6 && Object.keys(c.crack).length === 3 && c.baitFail.length >= 2; }));
  const rickC = JSON.parse(fs.readFileSync('src/chapters/lake-ulysses/content/rick.json', 'utf8'));
  check('delivery: Rick has it on every node but the shut door, with a guard, cracks and bounce lines', Object.entries(rickC.nodes).every(([id, n]) => (id === 'rick_shut_down') !== hasDelivery(n)) && rickC.guard === 6 && Object.keys(rickC.crack).length === 3 && rickC.baitFail.length >= 2);
  const harsh = previewDelivery(st, n1, 'harsh', null);
  const soft = previewDelivery(st, n1, 'soft', null);
  const white = previewDelivery(st, n1, 'white', null, { whiteUsed: 0 });
  const over = previewDelivery(st, n1, 'white', null, { whiteUsed: WHITE_BUDGET });
  const bait = previewDelivery(st, n1, 'bait', null);
  const bounce = previewDelivery({ ...st, trust: BAIT_MIN_BARS - 1 }, n1, 'bait', null);
  check('delivery: harsh truth is the authored truth and opens the guard most among truths', harsh.meters.integrity === 2 && harsh.meters.stability === -2 && harsh.guard === -2 && soft.guard === -1, JSON.stringify(harsh));
  check('delivery: a soft truth costs no battery and builds bars', !soft.meters.stability && soft.meters.trust === 1 && soft.lake === -1, JSON.stringify(soft));
  check('delivery: a white lie is light (lake +1, no Wi-Fi fog) inside the budget', white.lake === 1 && !white.meters.lucidity && white.meters.trust === 1 && white.guard === -1 && !white.over, JSON.stringify(white));
  check('delivery: one white lie too many lands like the authored lie (lake +4, guard up)', over.over && over.lake === 4 && over.guard === 1, JSON.stringify(over));
  check('delivery: bait opens the guard most but costs bars and the lake; it bounces with low bars', bait.guard === -3 && bait.meters.trust === -2 && bait.meters.stability === -1 && bait.lake === 3 && bounce.bounced && bounce.guard === 2, JSON.stringify([bait, bounce]));
  const landed = buildDelivery(n1, 'bait', { trust: 5 });
  const bounced = buildDelivery(n1, 'bait', { trust: 2, baitFail: sam.baitFail, pick: 0 });
  check('delivery: a bait that lands takes the truth path; one that bounces takes the lie path with a bounce line', landed.edge.nextNodeId === n1.swipes.truth.nextNodeId && bounced.edge.nextNodeId === n1.swipes.lie.nextNodeId && bounced.edge.npcReaction === sam.baitFail[0] && landed.bidKey === null);
  check('delivery: white lies stay a bid (comfort), the soft truth keeps the truth side', buildDelivery(n1, 'white', {}).bidKey === 'lie' && buildDelivery(n1, 'soft', {}).swipeKey === 'truth');
  check('delivery: with the battery at 1 or less you are too tired to push all the way (harsh and bait lock to soft and white)', tooTired({ stability: 1 }) && tooTired({ stability: 0 }) && !tooTired({ stability: 2 }) && !tooTired({}));
  const text = previewText(soft);
  const hidden = previewText(soft, { hidden: true });
  check('delivery: the strip shows numbers, and only the name under an ailment', text.head === 'SOFT TRUTH' && text.parts.includes('BARS +1') && text.parts.some((p) => p.startsWith('GUARD')) && hidden.parts.join() === '? ? ?' && hidden.head === 'SOFT TRUTH', JSON.stringify([text, hidden]));
  check('delivery: ailments are low battery, fogged Wi-Fi, a scrambling clock, being shut out (not mild clock slip or low bars)', hasAilment({ ...st, stability: 2 }) && hasAilment({ ...st, lucidity: 3 }) && hasAilment({ ...st, integrity: 2 }) && hasAilment(st, { shutOut: true }) && !hasAilment({ ...st, integrity: 5, trust: 1 }) && !hasAilment(st));
}

// ── The FEELZ feed (Phase 11 step 5): channels on one clock ──
{
  const { readingMs, timeline, beatAt } = await import('../src/engine/feedClock.js');
  const feed = JSON.parse(fs.readFileSync('src/chapters/lake-ulysses/content/feed.json', 'utf8'));
  const bob = JSON.parse(fs.readFileSync('src/chapters/lake-ulysses/content/bob_baiter.json', 'utf8'));
  const ch = { beats: [{ text: 'abc' }, { text: 'a longer line here', holdMs: 5000 }, { text: 'x', autoAdvanceMs: 2500 }] };
  const tl = timeline(ch, 'normal');
  check('feed: a beat lasts its reading time (hold or auto-advance win), and the timeline adds up', readingMs({ text: 'abc' }) === 1800 + 3 * 55 && tl.starts.join() === `0,${1800 + 165},${1965 + 5000}` && tl.length === 1965 + 5000 + 2500);
  check('feed: faster text speed shortens a beat', readingMs({ text: 'abcdef' }, 'fast') < readingMs({ text: 'abcdef' }, 'normal'));
  check('feed: the beat at a time is the last one started', beatAt(tl.starts, 0) === 0 && beatAt(tl.starts, 1964) === 0 && beatAt(tl.starts, 1965) === 1 && beatAt(tl.starts, 99999) === 2);
  check('feed: Bob keeps all 30 original beats, and every comment track points at a real beat', bob.beats.length === 30 && Object.keys(feed.bobComments).every((k) => Number(k) < bob.beats.length));
  check('feed: every channel has an id, a name, a tag and beats with words', feed.channels.every((c) => c.id && c.name && c.tag && c.beats.length && c.beats.every((b) => b.text)));
}

// ── The morning-after feed (Phase 11 feed phase 3): each channel reflects the run ──
{
  const { epilogueFacts, pickEpilogue } = await import('../src/engine/feedEpilogue.js');
  const epi = JSON.parse(fs.readFileSync('src/chapters/lake-ulysses/content/feed_epilogue.json', 'utf8'));
  const open = JSON.parse(fs.readFileSync('src/chapters/lake-ulysses/content/feed.json', 'utf8'));
  const ids = new Set(['bob', ...open.channels.map((c) => c.id)]);
  const pick = (state) => Object.fromEntries(pickEpilogue(epi.channels, epilogueFacts(state)).map((c) => [c.id, c]));
  const quiet = pick({ truthDebt: 9, choices: { deborah_01: 'lie', rick_shut_down: 'truth' }, bonds: {}, storiesHeard: [], guard: { SAMUN: 3 }, reckoningChoices: ['down', 'down'] });
  const warm = pick({ truthDebt: 1, choices: { deborah_01: 'truth' }, bonds: { DEBORAH: { syncs: 2, bids: 1 }, RWANDA: { syncs: 2, bids: 1 }, RICK: { syncs: 2, bids: 1 } }, storiesHeard: ['DEBORAH'], guard: { SAMUN: 0 }, reckoningChoices: ['confess', 'down'] });
  check('morning feed: every epilogue channel is one of the opening channels, and every one has a fallback', epi.channels.every((c) => ids.has(c.id) && c.variants.some((v) => !v.when)) && epi.channels.length === ids.size);
  check('morning feed: a murky lake, no trust, Rick shut out, quiet baptism', quiet.bob.variant === 2 && quiet.grade.variant === 1 && quiet.barlot.variant === 1 && quiet.wall.variant === 1 && quiet.fixes.variant === 2 && quiet.pastor.variant === 1);
  check('morning feed: a clear lake, Deborah\'s story, Rwanda and Rick trusted, Samun\'s guard broken, a confession', warm.bob.variant === 0 && warm.grade.variant === 0 && warm.barlot.variant === 0 && warm.wall.variant === 0 && warm.fixes.variant === 0 && warm.pastor.variant === 0);
  check('morning feed: the ad counts your lies ({lies} filled), and zero gets its own line', /told 1 lies/.test(quiet.ad.beats[0].text) && /zero lies/.test(pick({ truthDebt: 0, choices: { a_1: 'truth' } }).ad.beats[0].text));
}

// First choices that matter (engine/firstMarks.js).
{
  const { lakeMarks, hallwayEcho, SWIM } = await import('../src/engine/firstMarks.js');
  const install = JSON.parse(fs.readFileSync('src/chapters/lake-ulysses/content/feelz_install.json', 'utf8'));
  const names = install.beats.flatMap((b) => b.interactive?.options ?? []).filter((o) => o.store === 'handle').map((o) => o.label);
  check('first marks: every install username has a swim style', names.length > 0 && names.every((n) => SWIM[n]));
  check('first marks: the install stores both permission answers', ['permFace', 'permVoice'].every((k) => install.beats.some((b) => (b.interactive?.options ?? []).filter((o) => o.store === k).length === 2)));
  check('first marks: a fresh run leaves no marks and no hallway line', lakeMarks({}).length === 0 && hallwayEcho({}) === '');
  const m = lakeMarks({ handle: 'STILL_RINGING', permFace: "DON'T ALLOW", permVoice: 'ALLOW', intakeLean: { still: 1, move: 2 } });
  check('first marks: username, refused face, intake lean all show on the lake', m.includes('is-swim-halt') && m.includes('is-shy') && !m.includes('is-hushed') && m.includes('is-surface-choppy'));
  check('first marks: the hallway line follows what you refused', /face/.test(hallwayEcho({ permFace: "DON'T ALLOW", permVoice: 'ALLOW' })) && /listen/.test(hallwayEcho({ permFace: 'ALLOW', permVoice: "DON'T ALLOW" })) && /everything/.test(hallwayEcho({ permFace: 'ALLOW', permVoice: 'ALLOW' })));
}

// The run code (engine/runCode.js): the QR link, the save file.
{
  const { encodeRunCode, decodeRunCode, mergeSave, runEntry, runLink, RUNS_IN_CODE } = await import('../src/engine/runCode.js');
  const runs = Array.from({ length: 7 }, (_, i) => runEntry({ loadout: ['Guns', 'Bible', 'Crystals'][i % 3], truthDebt: i, choices: { a: 'lie', b: 'truth', c: i ? 'lie' : 'truth' }, bonds: {}, storiesHeard: i ? ['SAMUN'] : [], handle: 'DampButFine' }, { endingKey: 'FUNCTIONAL_MASK', chapterId: 'lake-ulysses', file: `FP-00000${i}-x`, at: new Date(Date.UTC(2026, 9, 10 + i)) }));
  const save = { endingsSeen: ['FUNCTIONAL_MASK', 'CLEAN_CUT'], chaptersCompleted: ['lake-ulysses'], history: runs };
  const code = encodeRunCode(save);
  const back = decodeRunCode(code);
  check('run code: round trip keeps endings and the last runs', back.ok && back.data.endingsSeen.length === 2 && back.data.history.length === RUNS_IN_CODE && back.data.history.at(-1).id === 'FP-000006-x' && back.data.history.at(-1).loadout === 'Guns' && back.data.history.at(-1).lies === 2 && back.data.history.at(-1).heard[0] === 'SAMUN' && back.data.history.at(-1).at === '2026-10-16');
  const broken = code.slice(0, 10) + (code[10] === 'A' ? 'B' : 'A') + code.slice(11);
  check('run code: a damaged code is caught, not half-read', !decodeRunCode(broken).ok && !decodeRunCode('').ok && !decodeRunCode('hello').ok);
  const merged = mergeSave({ endingsSeen: ['CLEAN_CUT'], chaptersCompleted: [], history: [runs[0]] }, back.data);
  check('run code: import merges (union of endings, runs by id, nothing lost)', merged.endingsSeen.length === 2 && merged.history.length === 1 + RUNS_IN_CODE && merged.history[0].id === runs[0].id);
  check('run code: the link is short enough to scan off a screen', runLink(code, 'https://dreamxtre.me').length < 700);
}

// Saves are per chapter (shell/save.js), and saves from before that still read.
{
  const store = new Map();
  const before = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const s = await import('../src/shell/save.js');
  const { chapterStatus, featuredChapter } = await import('../src/chapters/registry.js');
  const oldCp = { chapterId: 'lake-ulysses', sceneId: 'samun', state: { a: 1 }, version: 1, at: 5 };
  store.set('dreamxtreme:save', JSON.stringify({ endingsSeen: ['CLEAN_CUT'], chaptersCompleted: ['lake-ulysses'], lastRun: { truthDebt: 3 } }));
  store.set('dreamxtreme:checkpoint', JSON.stringify(oldCp));
  check('save: an old save keeps its ending, last run and checkpoint', s.hasEnding(s.loadSave(), 'lake-ulysses', 'CLEAN_CUT') && s.loadLastRun('lake-ulysses').truthDebt === 3 && s.loadCheckpoint('lake-ulysses').sceneId === 'samun');
  check('save: chapter 1 endings and last run are not chapter 2 ones', !s.hasEnding(s.loadSave(), 'two', 'CLEAN_CUT') && s.loadLastRun('two') === null && s.loadCheckpoint('two') === null);
  s.recordEnding('two', 'COLLAPSE');
  s.recordLastRun('two', { truthDebt: 7 });
  check('save: the same ending name in chapter 2 stays there', s.hasEnding(s.loadSave(), 'two', 'COLLAPSE') && !s.hasEnding(s.loadSave(), 'lake-ulysses', 'COLLAPSE') && s.loadLastRun('two').truthDebt === 7 && s.loadLastRun('lake-ulysses').truthDebt === 3);
  s.saveCheckpoint({ chapterId: 'two', sceneId: 'x', state: {}, version: 1 });
  check('save: a run in chapter 2 does not cost the one in chapter 1', s.latestCheckpoint().chapterId === 'two' && s.loadCheckpoint('lake-ulysses').state.a === 1);
  s.clearCheckpoint('two');
  check('save: clearing one checkpoint leaves the other', s.latestCheckpoint().chapterId === 'lake-ulysses');
  s.clearCheckpoint('lake-ulysses');
  check('save: no checkpoints left', s.latestCheckpoint() === null);
  const chapters = { one: {}, two: {}, three: { soon: true } };
  const none = { chaptersCompleted: [] }, one = { chaptersCompleted: ['one'] }, both = { chaptersCompleted: ['one', 'two'] };
  check('chapters: card status', chapterStatus('one', none, null, chapters) === 'NEW' && chapterStatus('one', one, null, chapters) === 'PLAYED' && chapterStatus('two', one, null, chapters) === 'UP NEXT' && chapterStatus('two', one, oldCp, chapters) === 'IN PROGRESS' && chapterStatus('three', both, null, chapters) === 'COMING SOON');
  check('chapters: the big card', featuredChapter(none, null, chapters) === 'one' && featuredChapter(one, null, chapters) === 'two' && featuredChapter(both, null, chapters) === 'two' && featuredChapter(both, { chapterId: 'one' }, chapters) === 'one');
  globalThis.localStorage = before;
}

// The FEELZ check-in answers do something, and the app says what (feelz_launch.json).
{
  const launch = JSON.parse(fs.readFileSync('src/chapters/lake-ulysses/content/feelz_launch.json', 'utf8'));
  const opts = launch.beats.flatMap((b) => b.interactive?.options ?? []).filter((o) => o.record);
  check('check-in: every answer gets a hint line from the app', opts.length === 8 && opts.every((o) => o.reply));
  const water = opts.filter((o) => o.record === 'water');
  const fine = opts.filter((o) => o.record === 'fine');
  check('check-in: water most days or more = on edge; less = nothing', water.slice(2).every((o) => o.set?.onEdge) && water.slice(0, 2).every((o) => !o.set && !o.effects));
  check('check-in: fine trades battery and bars, nearly every day adds a white lie', fine[0].effects.trust === 1 && fine[2].effects.stability === 1 && fine[3].set.whiteBonus === 1 && !fine[1].effects);
  const { buildDelivery, WHITE_BUDGET } = await import('../src/engine/delivery.js');
  const samN = JSON.parse(fs.readFileSync('src/chapters/lake-ulysses/content/samun.json', 'utf8')).nodes.samun_01;
  check('check-in: the extra white lie moves the budget', !buildDelivery(samN, 'white', { whiteUsed: WHITE_BUDGET, budget: WHITE_BUDGET + 1 }).over && buildDelivery(samN, 'white', { whiteUsed: WHITE_BUDGET }).over);
}

// Stop-motion loops (ui/stopMotion.js): every beat's `loop` names a motif that exists.
{
  const dir = 'src/chapters/lake-ulysses/content/';
  const bad = [];
  let n = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    let j; try { j = JSON.parse(fs.readFileSync(dir + f, 'utf8')); } catch { continue; }
    for (const b of j.beats ?? []) if (b.loop) { n++; for (const k of [].concat(b.loop)) if (!LOOP_KEYS.includes(k)) bad.push(`${f}:${k}`); }
  }
  check('stop-motion: every beat loop names a real motif (' + n + ' beats use one)' + (bad.length ? ' bad: ' + bad.join(',') : ''), n > 0 && bad.length === 0);
}

// ── A feeling someone gives you: why, who from, and waiting its turn ──
{
  const NAMES = /\b(anger|angry|fear|afraid|sad|sadness|happy|anxiety|anxious|disgust|surprise|trust)\b/i;
  for (const npc of Object.keys(GIFTS)) {
    const nodes = Object.values(JSON.parse(fs.readFileSync(`src/chapters/lake-ulysses/content/${npc.toLowerCase()}.json`, 'utf8')).nodes);
    const sides = [...new Set(nodes.flatMap((n) => n.bid ?? []))];
    check(`${npc}: a line for every way you can turn toward them, naming no feeling`, sides.length > 0 && sides.every((s) => GIFT_LINES[npc]?.[s] && !NAMES.test(giftLine(npc, s))));
  }
  check('gift: the tag says who, or both for two', giftTagText(['DEBORAH']) === 'FROM DEBORAH' && giftTagText(['DEBORAH', 'RICK']) === 'DEBORAH + RICK LET YOU IN' && giftTagText([]) === '');
  check('gift: saves from before the queue still read', waitingFeelings({ pendingFresh: 'Trust' })[0].emotion === 'Trust' && waitingFeelings({ pendingFresh: null }).length === 0 && waitingFeelings({}).length === 0);
}

// ── Masks, the portrait glitch and the line you earn in a room ──
{
  const n = { mask: 'Happy', mood: 'Fear' };
  check('mask: worn until the guard is down to the slip point', wearsMask(n, 6) && wearsMask(n, 5) && !wearsMask(n, 4) && wearsMask(n, undefined) && !wearsMask({ mood: 'Fear' }, 6));
  check('mask: the feeling under it takes it off; another feeling leaves it on', unmaskCause(n, { emotion: 'Fear', guard: 6, guardAfter: 5 }) === 'felt' && unmaskCause(n, { emotion: 'Happy', guard: 6, guardAfter: 5 }) === null);
  check('mask: one harsh truth on the first card is enough to push it off', unmaskCause(n, { emotion: 'Happy', guard: 6, guardAfter: 6 + buildDelivery({ swipes: { truth: {}, lie: {} }, delivery: {} }, 'harsh').guardDelta }) === 'pushed');
  check('mask: caught contradicting yourself, it holds', unmaskCause(n, { emotion: 'Fear', guard: 6, caught: true }) === null);
  const dir = 'src/chapters/lake-ulysses/';
  const NAMES = /\b(anger|angry|fear|afraid|sad|sadness|happy|anxiety|anxious|disgust|surprise|trust)\b/i;
  for (const key of ['deborah', 'rwanda', 'samun', 'rick']) {
    const npc = JSON.parse(fs.readFileSync(dir + `content/${key}.json`, 'utf8'));
    const conf = JSON.parse(fs.readFileSync(dir + `content/confront_${key}.json`, 'utf8'));
    const masks = [...new Set(Object.values(npc.nodes).map((x) => x.mask).filter(Boolean))];
    check(`${key}: the secret opener starts in a mask, whatever your class`, ['Guns', 'Bible', 'Crystals'].every((c) => wearsMask({ ...npc.nodes[key + '_01_secret'], mood: moodFor(npc.nodes[key + '_01_secret'], c) }, npc.guard)));
    check(`${key}: every mask has its own words, and they never name a feeling`, masks.every((m) => hasMaskLines(npc.npc, m) && ['found', 'pushed'].every((w) => !NAMES.test(maskLine(npc.npc, m, w))) && ['truth', 'lie'].every((s) => !NAMES.test(maskLine(npc.npc, m, 'felt', s)))));
    check(`${key}: the line you earn is known in the room`, ['Guns', 'Bible', 'Crystals'].every((c) => carriedLineOf(conf.beats, c)));
    const room = fs.readFileSync(dir + `minigames/${{ deborah: 'deborah-hallway', rwanda: 'rwanda-alley', samun: 'samun-garage', rick: 'rick-barlot' }[key]}.js`, 'utf8');
    const sounds = [...room.matchAll(/sound: '(\w+)'/g)].map((m) => m[1]);
    check(`${key}: every object has a 9x9 picture for the note`, sounds.length === 3 && sounds.every((s) => TRINKETS[`${key}:${s}`]?.length === 9 && TRINKETS[`${key}:${s}`].every((r) => r.length === 9)));
  }
  const ticks = [...Array(1000)].map((_, i) => i * 16);
  const moved = (st, t) => { const a = bandFor(st, t), b = bandFor(st, t + 16); return a && b ? Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) : 0; };
  check('glitch: the hint is clean except on the beat the line slips on', ticks.every((t) => !!bandFor({ mode: 'hint' }, t) === maskShowing(t)));
  check('glitch: the band drifts, never jumps (under 5% of the picture a frame), and never pops in', ['hint', 'crack', 'settle'].every((mode) => ticks.every((t) => moved({ mode, since: 0 }, t) < 5)) && [0, MASK_BEAT.ms - 1].every((t) => { const b = bandFor({ mode: 'hint' }, t); return b[0] > 99 || b[1] < 1; }));
  check('edges: the glitch is hard, a mask coming off softens from it, and a wash starts at nothing and ends at everything', ['hint', 'crack'].every((mode) => featherFor({ mode }, [27, 45]) === 0) && featherFor({ mode: 'settle', cracked: true }, [27, 45]) === 0 && featherFor({ mode: 'settle', cracked: true }, [10, 80]) === 20 && washAt(0)[1] >= 100 && washAt(WASH_MS - 1)[0] < 1 && washAt(WASH_MS) === null && washAt(0, true) === null);
  check('glitch: cracked, it opens once and then holds still', ticks.filter((t) => t > 500).every((t) => moved({ mode: 'crack', since: 0 }, t) === 0));
  check('glitch: settled, the whole picture is the real color', ticks.filter((t) => t >= SETTLE_MS).every((t) => bandFor({ mode: 'settle', since: 0 }, t).join() === '0,100'));
  check('signal: the foggier you are the worse it gets, never quite clean, and tuning in helps', [10, 8, 6, 4, 2, 0].every((l, i, a) => !i || signalNoise(l) >= signalNoise(a[i - 1])) && signalNoise(10) > 0 && signalNoise(0) === 1 && signalNoise(2, true) < signalNoise(5));
  check('signal: rows bend, never jump (under 1.5% of the picture a frame, even at the worst)', ticks.every((t) => [0.1, 0.35, 0.7].every((y) => Math.abs(bendAt(y, t, 1)) <= MAX_BEND && Math.abs(bendAt(y, t + 16, 1) - bendAt(y, t, 1)) < 0.015)));
  check('signal: fogged, the color is hard to read but never all gone', ticks.every((t) => { const b = bandFor({ mode: 'hint' }, t); if (!b || b[0] < 5 || b[1] > 95) return true; const rows = [...Array(14)].map((_, i) => (b[0] + i) / 100); const lost = rows.filter((y) => rowLost(y, t)).length; return lost < 14; }));
  check('signal: the fog tear never runs over the mask beat', ticks.every((t) => !(rollFor(t) && bandFor({ mode: 'hint' }, t)) ));
  check('sight: steady meters spoil nothing; each low one has its own way', sightOf({}) === null && sightOf({ lucidity: 4, integrity: 4, stability: 3 }) === null && sightOf({ lucidity: 3 }) === 'fog' && sightOf({ integrity: 3 }) === 'clock' && sightOf({ stability: 2 }) === 'battery');
  check('sight: one at a time, the lowest', sightOf({ lucidity: 3, integrity: 1, stability: 2 }) === 'clock' && sightOf({ lucidity: 3, integrity: 3, stability: 0 }) === 'battery');
  check('sight: every kind has its line', ['fog', 'clock', 'battery'].every((k) => SIGHT_LINES[k]));
  check('sight: tired, the band sinks back before the top, without jumping or popping in', ticks.every((t) => { const st = { mode: 'hint', tired: true }, b = bandFor(st, t); return !b || (b[0] >= 40 && moved(st, t) < 5); }) && bandFor({ mode: 'hint', tired: true }, 0)[0] === 100 && bandFor({ mode: 'hint', tired: true }, MASK_BEAT.ms - 1)[0] > 99);
  check('glitch: Reduce Effects never moves', ['hint', 'crack', 'settle'].every((mode) => new Set(ticks.map((t) => JSON.stringify(bandFor({ mode, since: 0 }, t, true)))).size === 1));
  check('mask beat: on edge shows longer, never always', MASK_BEAT.edgeMs > MASK_BEAT.ms && MASK_BEAT.edgeMs < MASK_BEAT.every);
}

// Two feelings as two notes: the wheel's distance is the interval.
{
  const cents = (s) => { const p = feelingPair(s, 262); return Math.round(1200 * Math.log2(p.yours / p.theirs)); };
  check('pair: unison, fifth, whole tone, third, tritone', [0, 1, 2, 3, 4].map(cents).join() === '0,702,204,386,583', [0, 1, 2, 3, 4].map(cents).join());
  check('pair: their note is the root at every distance', WHEEL_RATIOS.every((_, s) => feelingPair(s, 262).theirs === 262));
  check('pair: unknown feeling, no sound', feelingPair(null, 262) === null);
}

console.log(failed ? `\n${failed} failed, ${passed} passed` : `\nall ${passed} passed`);
process.exit(failed ? 1 : 0);
