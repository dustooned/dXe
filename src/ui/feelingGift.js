// A feeling someone gave you, as one object you can follow the whole way:
//
//   giftNote    their answer lands: its picture comes loose from their
//               portrait and settles beside a line saying why it's yours
//   flyToSlice  the next time the wheel shows, the same picture flies in and
//               the slice cracks open under it (scenes.css "fresh slice")
//   giftTag     who it came from, under the wheel, until you first use it
//
// The feeling is only ever a picture and a color here, never named. Reduce
// Effects: no flight, the note and the tag are simply there.
// When and from whom: engine/unlocks.js and scenes/dialogScene.js.
import { iconHtml } from './feelingIcons.js';
import { emotionColor } from '../engine/loadout.js';

const calm = () => document.documentElement.classList.contains('is-reduced-effects');
export const FLIGHT = { delay: 350, ms: 760 }; // lands as the slice cracks (1.1 s)

const middle = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

// `after` ms before it starts (a mask coming off goes first). `again`: a
// redraw, already landed. Call lift(portraitEl) once it's on the page.
export function giftNote({ emotion, line, after = 900, again = false }) {
  const el = document.createElement('div');
  el.className = `dx-gift-note${again || calm() ? ' is-landed' : ''}`;
  el.style.setProperty('--gift', emotionColor(emotion));
  el.style.setProperty('--after', `${after}ms`);
  el.innerHTML = `<span class="dx-gift-note__icon" aria-hidden="true">${iconHtml(emotion)}</span><p class="dx-gift-note__why"></p>`;
  el.querySelector('p').textContent = line;
  const icon = el.firstElementChild;
  return {
    el,
    lift(portraitEl) {
      if (again || calm() || !el.isConnected) return;
      const from = middle(portraitEl.getBoundingClientRect());
      const to = middle(icon.getBoundingClientRect());
      const off = `translate(${from.x - to.x}px, ${from.y - to.y}px)`;
      icon.animate([
        { transform: `${off} scale(1)`, opacity: 0 },
        { transform: `${off} scale(1.6)`, opacity: 1, offset: 0.2 },
        { transform: 'none', opacity: 1 },
      ], { duration: 1100, delay: after, easing: 'steps(12, end)', fill: 'backwards' });
    },
  };
}

// `slice` is the slice's picture on the wheel, measured before the wheel
// lifts; `wheel` the dartboard element (it grows 1.75x and rises 18%, see
// dx-receive-lift). Two givers (Trust): one piece from each side, and they
// meet there.
export function flyToSlice(host, { emotion, slice, wheel, givers = 1 }) {
  if (calm()) return;
  const h = host.getBoundingClientRect();
  const w = wheel.getBoundingClientRect();
  const c = middle(w);
  const s = middle(slice);
  const to = { x: c.x + (s.x - c.x) * 1.75 - h.left, y: c.y - w.height * 0.18 + (s.y - c.y) * 1.75 - h.top };
  const starts = givers > 1 ? [0.08, 0.92] : [0.12];
  starts.forEach((x) => {
    const el = document.createElement('div');
    el.className = 'dx-gift-fly';
    el.setAttribute('aria-hidden', 'true');
    el.style.color = emotionColor(emotion);
    el.innerHTML = iconHtml(emotion);
    host.appendChild(el);
    const at = (px, py, k) => `translate(${px}px, ${py}px) translate(-50%, -50%) scale(${k})`;
    const from = { x: h.width * x, y: h.height * 0.36 };
    const trip = el.animate([
      { transform: at(from.x, from.y, 1) },
      { transform: at((from.x + to.x) / 2, Math.min(from.y, to.y) + Math.abs(to.y - from.y) * 0.2, 1.3), offset: 0.5 },
      { transform: at(to.x, to.y, 1.5) },
    ], { duration: FLIGHT.ms, delay: FLIGHT.delay, easing: 'steps(10, end)', fill: 'both' });
    trip.onfinish = () => el.remove();
    trip.oncancel = () => el.remove();
  });
}

// Under the wheel if there's room; on the card's bottom edge if the contacts or
// the lake are in the way (a long question on a small phone). Needs layout.
export function placeGiftTag(screen) {
  const tag = screen?.querySelector('.dx-gift-tag');
  if (!tag) return;
  tag.classList.remove('is-up');
  const t = tag.getBoundingClientRect();
  const tight = [...screen.querySelectorAll('.dx-dock, .dx-lake')].some((e) => {
    const r = e.getBoundingClientRect();
    return r.height && t.height && t.bottom > r.top && t.top < r.bottom;
  });
  tag.classList.toggle('is-up', tight);
}

// `arriving`: it prints as the slice settles, not before.
export function giftTag({ emotion, text, arriving = false }) {
  const el = document.createElement('p');
  el.className = `dx-gift-tag${arriving && !calm() ? ' is-arriving' : ''}`;
  el.style.setProperty('--gift', emotionColor(emotion));
  el.innerHTML = `${iconHtml(emotion)}<span></span>`;
  el.lastElementChild.textContent = text;
  return el;
}
