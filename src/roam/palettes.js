// Four shades at a time, like the old handhelds. Everything is drawn in GREY
// and recolored on the way out, so an area's mood is one word: ordinary places
// are GREY, an opponent's place wears the palette of their main feeling.
// Dark to light. The third shade sits near the feeling's color (style.css
// --color-feelz-*).
export const GREY = ['#000000', '#585858', '#a8a8a8', '#f0f0f0'];
export const PALETTES = {
  Anger: ['#300408', '#901820', '#f05048', '#ffe0d0'],
  Fear: ['#180838', '#4828a0', '#9078ff', '#ece4ff'],
  Anxiety: ['#301000', '#a04800', '#ff9820', '#fff0d0'],
  Trust: ['#002820', '#087058', '#30c898', '#d8fff0'],
  Disgust: ['#102008', '#386818', '#80c030', '#f0ffd0'],
  Happy: ['#302000', '#987000', '#f8d020', '#fffce0'],
  Sadness: ['#001038', '#1848a0', '#48a0f8', '#dcf0ff'],
  Surprise: ['#300828', '#982080', '#f868d0', '#ffe4f8'],
};

// An opponent's main feeling: the MOOD most of their lines have; the first one
// they show breaks a tie.
export function majorEmotion(npc) {
  const count = {};
  for (const { mood } of Object.values(npc.nodes)) if (mood) count[mood] = (count[mood] ?? 0) + 1;
  return Object.keys(count).reduce((best, m) => (best && count[best] >= count[m] ? best : m), null);
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Swap the four greys on a canvas for `palette`. `darker` drops every pixel
// that many shades: how these screens faded out.
// `squash`: the picture isn't in the four greys yet; bring it down to them.
export function recolor(g, palette = GREY, darker = 0, squash = false) {
  if (palette === GREY && !darker && !squash) return;
  const { width, height } = g.canvas;
  const img = g.getImageData(0, 0, width, height);
  const to = palette.map(rgb);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const shade = d[i] < 44 ? 0 : d[i] < 128 ? 1 : d[i] < 204 ? 2 : 3;
    const c = to[Math.max(0, shade - darker)];
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
  }
  g.putImageData(img, 0, 0);
}

// Bring a grey picture down to the four greys with a checker of dots between
// them. strength 0 = hard edges, 1 = the full pattern.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const LEVELS = GREY.map((hex) => rgb(hex)[0]);
export function ditherShade(value, x, y, strength = 1) {
  let low = 0;
  while (low < 2 && value >= LEVELS[low + 1]) low += 1;
  const between = (value - LEVELS[low]) / (LEVELS[low + 1] - LEVELS[low]);
  const dot = 0.5 + ((BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 - 0.5) * strength;
  return between > dot ? low + 1 : low;
}
export function dither(g, strength = 1) {
  const { width, height } = g.canvas;
  const img = g.getImageData(0, 0, width, height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = i / 4;
    const v = LEVELS[ditherShade(d[i], n % width, Math.floor(n / width), strength)];
    d[i] = v; d[i + 1] = v; d[i + 2] = v;
  }
  g.putImageData(img, 0, 0);
}
