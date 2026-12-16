// The line you earned by fixing something in someone's room: a note in your
// class's color with a little picture of the thing you fixed. It prints in the
// room the moment it's fixed (ui/walkRoom.js), stays with you to the door, and
// comes back as your option in the confrontation (scenes/cutsceneScene.js).
// Same note, same picture, so one explains the other.
import { CLASSES, classColor, forClass } from '../engine/loadout.js';

// 9x9, keyed by `<dialog scene id>:<the hotspot's sound>`, which is what
// run.secrets keeps (engine/walkSequencer.js).
export const TRINKETS = {
  'deborah:creak': ['#########', '#.......#', '#.#####.#', '#.......#', '#.####..#', '#.......#', '#.##..#.#', '#.......#', '#########'],
  'deborah:scuff': ['.........', '#.#.#.#.#', '#########', '#.......#', '#.##.##.#', '#.......#', '#########', '#.#.#.#.#', '.........'],
  'deborah:buzz': ['..#####..', '.#.....#.', '.#.#.#.#.', '.#..#..#.', '.#..#..#.', '..#.#.#..', '...###...', '...###...', '....#....'],
  'rwanda:peel': ['#########', '#..###..#', '#.#...#.#', '#.##.##.#', '#.#...#.#', '#.#.#.#.#', '#..###..#', '#.#####.#', '#########'],
  'rwanda:fizz': ['#########', '#.......#', '#.#.#.#.#', '#.###.#.#', '#.#.#.#.#', '#.......#', '#########', '..#...#..', '..#...#..'],
  'rwanda:click': ['.#######.', '###...###', '##.....##', '...###...', '..#.#.#..', '.#######.', '.##.#.##.', '.#######.', '.#######.'],
  'samun:slosh': ['.#######.', '#.......#', '#########', '#.......#', '#.......#', '#########', '#.......#', '#.......#', '.#######.'],
  'samun:flip': ['#########', '#.#...#.#', '#########', '#.......#', '#.#.#.#.#', '#.......#', '#.#.#...#', '#.......#', '#########'],
  'samun:static': ['......#..', '.....#...', '#########', '#.......#', '#.##.##.#', '#.##..#.#', '#.##.##.#', '#.......#', '#########'],
  'rick:tap': ['.....#...', '....#....', '.....#...', '.........', '...####..', '#..#....#', '#########', '.#######.', '..#####..'],
  'rick:peel': ['...###...', '#########', '#.......#', '#..###..#', '#..###..#', '#.......#', '#.#####.#', '#.......#', '#########'],
  'rick:tick': ['..##.....', '...#..##.', '...####..', '..#.#.#..', '.##.##.#.', '#.##..###', '#..#.#..#', '#..#.#..#', '.##...##.'],
};

export function trinketHtml(key, loadout) {
  const rows = TRINKETS[key];
  if (!rows) return `<span class="dx-carried__glyph">${CLASSES[loadout]?.glyph ?? ''}</span>`; // an older save, or a new room
  const cells = rows.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : ''))).join('');
  return `<svg viewBox="0 0 9 9" shape-rendering="crispEdges" fill="currentColor">${cells}</svg>`;
}

// The line itself: the confrontation's secret option, in your class's words.
export function carriedLineOf(beats, loadout) {
  const option = (beats ?? []).flatMap((b) => b.interactive?.options ?? []).find((o) => o.secret);
  return option ? forClass(option.label, loadout) : '';
}

// Fills `el` (a div in the room, the option's button in the confrontation).
export function fillCarriedLine(el, { key, loadout, tag, line }) {
  el.classList.add('dx-carried');
  el.style.setProperty('--cls', classColor(loadout));
  el.innerHTML = `<span class="dx-carried__icon" aria-hidden="true">${trinketHtml(key, loadout)}</span><span class="dx-carried__words"><span class="dx-carried__tag"></span><span class="dx-carried__line"></span></span>`;
  el.querySelector('.dx-carried__tag').textContent = tag;
  el.querySelector('.dx-carried__line').textContent = line;
  return el;
}
