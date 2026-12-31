// Walking around, as pure logic: no DOM, no clock, so the same inputs always
// give the same walk (scripts/test-roam.mjs). scenes/roamScene.js draws it.
//
// world: { start: {room, x, y, facing}, rooms: { [id]: {
//   map:    rows of tile characters (SOLID / WADE below),
//   story:  lines for the first time she's here (the narrator's page),
//   keychain: [lines, lines...] what IT and SO say when A finds nothing else,
//   things: [{ id, x, y, w, h, art, lines?, battle?, after?, solid?,
//              fix?: { hint, done, after },  something wrong she can put right: the
//                line offering it, the line when it's done, and what's said from then on
//                fix.finds: more lines, straight after `done`
//                fix.walk, fix.then: she walks off by herself ([{x} or {y}...], in
//                order), and at the end this is said
//              hideIf?: gone once this flag is set, joins?: lines as they join her,
//              then?: the scene after those }],
//   doors:  [{ id, x, y, w, h, approach, kind: 'enter'|'exit', to, spawn: {x, y, facing},
//              needs?: a thing's id that must come first, wait?: lines until then }] } } }
import { ROAM } from './config.js';

const SOLID = new Set(['#', 'w', 'W', 'R', 'H', 'f', '~', 'T']);
const WADE = 's';
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export function createRoam(world, { cfg = ROAM, state = null } = {}) {
  const T = cfg.tile;
  const at = state ?? world.start;
  const sim = {
    tick: 0,
    roomId: at.room,
    player: { x: at.x, y: at.y, facing: at.facing ?? 'down', moving: false, steps: 0, wading: false },
    door: null,     // { door, t } while going through one
    talk: null,     // the thing being talked to; the walk waits
    script: null,   // { steps, then } while her feet decide for her
    flags: { ...(state?.flags ?? {}) },
    events: [],     // what happened this step: door, room, talk
  };
  let next = null;      // the script waiting for the talk to end
  let doorArmed = true; // off after arriving, until she steps off the doorway

  const room = () => world.rooms[sim.roomId];
  const things = () => room().things.filter((t) => !t.hideIf || !sim.flags[t.hideIf]);
  const boxAt = (x, y) => ({ x: x + cfg.box.x, y: y + cfg.box.y, w: cfg.box.w, h: cfg.box.h });
  const tileAt = (px, py) => room().map[Math.floor(py / T)]?.[Math.floor(px / T)];

  function blocked(x, y) {
    const b = boxAt(x, y);
    const { map } = room();
    if (b.x < 0 || b.y < 0 || b.x + b.w > map[0].length * T || b.y + b.h > map.length * T) return true;
    for (let r = Math.floor(b.y / T); r <= Math.ceil((b.y + b.h) / T) - 1; r++) {
      for (let c = Math.floor(b.x / T); c <= Math.ceil((b.x + b.w) / T) - 1; c++) if (SOLID.has(map[r][c])) return true;
    }
    return things().some((t) => t.solid !== false && overlap(b, t));
  }

  // One axis at a time, so pushing diagonally into a wall slides along it.
  // Stopped short, she ends flush on the pixel edge. -> did she move
  function moveAxis(axis, d) {
    const p = sim.player;
    if (!d) return false;
    const to = p[axis] + d;
    const free = (v) => !(axis === 'x' ? blocked(v, p.y) : blocked(p.x, v));
    if (free(to)) { p[axis] = to; return true; }
    const flush = d > 0 ? Math.floor(to) : Math.ceil(to);
    if ((flush - p[axis]) * d > 0 && free(flush)) { p[axis] = flush; return true; }
    return false;
  }

  // Walking straight into a corner she only just clips: ease around it.
  function roundCorner(axis, dir, speed) {
    const p = sim.player;
    const side = axis === 'x' ? 'y' : 'x';
    for (let k = 1; k <= cfg.cornerPx; k++) {
      for (const s of [-1, 1]) {
        const x = p.x + (axis === 'x' ? dir : s * k);
        const y = p.y + (axis === 'y' ? dir : s * k);
        if (!blocked(x, y)) return moveAxis(side, s * Math.min(speed, k));
      }
    }
    return false;
  }

  function walk(input) {
    const p = sim.player;
    const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    p.moving = !!(dx || dy);
    p.wading = tileAt(p.x + 8, p.y + 14) === WADE;
    if (!p.moving) return;
    // She keeps facing the way she was if that way is still held.
    const [fx, fy] = DIRS[p.facing];
    if (!((fx && fx === dx) || (fy && fy === dy))) p.facing = dx ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    const straight = !dx || !dy;
    const per = (straight ? cfg.speed : cfg.normalizeDiagonal ? cfg.speed * Math.SQRT1_2 : cfg.diagonal) * (p.wading ? cfg.wadeSpeed : 1);
    const mx = moveAxis('x', dx * per);
    const my = moveAxis('y', dy * per);
    if (straight && !mx && !my) roundCorner(dx ? 'x' : 'y', dx || dy, per);
    p.steps += 1;
  }

  function checkDoor(input) {
    const b = boxAt(sim.player.x, sim.player.y);
    const mid = { x: b.x + b.w / 2, y: b.y + b.h / 2, w: 0.01, h: 0.01 };
    const door = (room().doors ?? []).find((d) => overlap(mid, d));
    if (!door) { doorArmed = true; return; }
    if (!doorArmed || !input[door.approach]) return;
    if (door.needs && !sim.flags[door.needs]) { // not yet: whoever minds it says why
      doorArmed = false;
      talk({ id: `${door.id}:wait`, lines: door.wait });
      return;
    }
    sim.door = { door, t: 0, fromX: sim.player.x };
    sim.player.moving = false;
    sim.events.push({ type: 'door', id: door.id });
  }

  // threshold -> room changes -> she's placed -> control comes back.
  function stepDoor() {
    const { door } = sim.door;
    const t = ++sim.door.t;
    if (t === cfg.door.switchAt) { sim.roomId = door.to; sim.events.push({ type: 'room', id: door.to }); }
    if (t === cfg.door.placeAt) { Object.assign(sim.player, door.spawn, { moving: false, wading: false }); doorArmed = false; }
    if (t >= (door.kind === 'enter' ? cfg.door.enterLock : cfg.door.exitLock)) sim.door = null;
  }

  // Walks to each step in turn, then whoever was waiting speaks. If something is
  // in the way she's put there, so a changed room can't leave her stuck.
  let stuck = 0;
  function stepScript() {
    const p = sim.player;
    const [to] = sim.script.steps;
    if (!to) {
      const { then } = sim.script;
      sim.script = null;
      p.moving = false;
      p.facing = then.y < p.y ? 'up' : 'down';
      talk(then);
      return;
    }
    const axis = to.x === undefined ? 'y' : 'x';
    const left = to[axis] - p[axis];
    if (left) {
      p.facing = axis === 'x' ? (left > 0 ? 'right' : 'left') : (left > 0 ? 'down' : 'up');
      p.moving = true;
      p.steps += 1;
      const moved = moveAxis(axis, Math.sign(left) * Math.min(cfg.speed, Math.abs(left)));
      stuck = moved ? 0 : stuck + 1;
      if (stuck > 30) { p[axis] = to[axis]; stuck = 0; }
    }
    if (p[axis] === to[axis]) sim.script.steps = sim.script.steps.slice(1);
  }

  // 0 = clear, 1 = black: down before the room changes, up after she's placed.
  sim.fade = () => {
    if (!sim.door) return 0;
    const { t } = sim.door;
    const { switchAt, placeAt } = cfg.door;
    return t < switchAt ? t / switchAt : t <= placeAt ? 1 : Math.max(0, 1 - (t - placeAt) / switchAt);
  };

  function talk(thing) {
    sim.talk = thing;
    sim.player.moving = false;
    sim.events.push({ type: 'talk', id: thing.id });
  }

  // What the A button would reach right now (the view marks it).
  sim.inReach = () => {
    if (sim.door || sim.talk || sim.script) return null;
    const p = sim.player;
    const [fx, fy] = DIRS[p.facing];
    const b = boxAt(p.x + fx * cfg.reach, p.y + fy * cfg.reach);
    return things().find((t) => t.lines && overlap(b, t)) ?? null;
  };

  // input: { up, down, left, right, act } — `act` only on the step it's pressed.
  sim.step = (input = {}) => {
    sim.tick += 1;
    sim.events = [];
    if (sim.talk) return;
    if (sim.door) { stepDoor(); return; }
    if (sim.script) { stepScript(); return; }
    const story = `story:${sim.roomId}`;
    if (room().story && !sim.flags[story]) {
      sim.flags[story] = true;
      talk({ id: story, lines: room().story });
      return;
    }
    walk(input);
    checkDoor(input);
    const thing = input.act ? sim.inReach() : null;
    if (thing) talk(thing);
    else if (input.act && room().keychain) {
      const key = `keychain:${sim.roomId}`;
      const n = sim.flags[key] ?? 0;
      sim.flags[key] = n + 1;
      talk({ id: key, lines: room().keychain[n % room().keychain.length] });
    }
  };

  // What they say now: `after` once their battle has been had.
  // A line with `ifFixed: id` is only said if she put that thing right.
  const isFixed = (thing) => !!sim.flags[`fixed:${thing.id}`];
  sim.linesOf = (thing) => (isFixed(thing) ? thing.fix.after : thing.after && sim.flags[thing.id] ? thing.after : thing.lines)
    .filter((l) => !l.ifFixed || sim.flags[`fixed:${l.ifFixed}`]);
  sim.isFixed = isFixed;
  sim.canFix = (thing) => !!thing.fix && !isFixed(thing);
  sim.fix = (thing) => {
    sim.flags[`fixed:${thing.id}`] = true;
    if (thing.fix.walk) next = { steps: thing.fix.walk, then: thing.fix.then };
  };
  // A thing's own scene (its fight, or the rabbit's toys), once.
  sim.battleOf = (thing) => (sim.flags[thing.id] ? null : thing.battle ?? null);
  sim.say = talk;
  sim.endTalk = () => { sim.talk = null; sim.script = next; next = null; };
  sim.room = room;
  sim.things = things;
  sim.blocked = blocked;

  // Enough to put her back exactly here (chapter run state).
  sim.snapshot = () => ({ room: sim.roomId, x: sim.player.x, y: sim.player.y, facing: sim.player.facing, flags: { ...sim.flags } });
  return sim;
}

// Real time in, whole simulation steps out: the walk runs at the same speed on
// a 60, 90 or 144 Hz screen. A long hitch is dropped, not fast-forwarded.
export function createClock(cfg = ROAM) {
  let owed = 0;
  return {
    advance(ms) {
      owed += (ms * cfg.hz) / 1000;
      const n = Math.floor(owed);
      owed -= n;
      return Math.min(n, cfg.maxCatchUp);
    },
  };
}
