// A thing she's looking at, close up: a very low-poly three.js model turning in
// a square frame, drawn 64 pixels wide and dithered down to the area's four shades,
// so it belongs with the sprites. three.js is only fetched the first time
// something is looked at. No WebGL2 (iPads before iOS 15) or no download: the
// flat sprite fills the frame instead.
// The models and how they turn: models.js.
import { GREY, dither, recolor } from './palettes.js';
import { thing } from './art.js';
import { MODELS, CLOSEUP } from './models.js';

const { size: SIZE } = CLOSEUP;
const rad = (deg) => (deg * Math.PI) / 180;

const SHAPES = {
  box: (T, s) => new T.BoxGeometry(...s),
  tube: (T, s, sides = 6) => new T.CylinderGeometry(...s, sides),
  ring: (T, s, sides = 9) => new T.TorusGeometry(s[0], s[1], 5, sides),
  gem: (T, s) => new T.IcosahedronGeometry(s[0], 0),
  cone: (T, s, sides = 4) => new T.ConeGeometry(...s, sides),
};
export const hasCloseup = (art) => art in MODELS;

// One renderer for the visit; browsers only allow a few. Held as a promise, so
// two quick looks share it. A phone can take the 3D away in the background:
// then the next look makes a new one.
let stage = null;
function getStage() {
  stage ??= makeStage();
  return stage.then((s) => {
    if (!s.renderer.getContext().isContextLost()) return s;
    stage = makeStage();
    return stage;
  });
}
async function makeStage() {
  const T = await import('./three.js');
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error('no WebGL2');
  T.ColorManagement.enabled = false;
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: false });
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  renderer.setSize(SIZE, SIZE, false);
  return { T, renderer };
}

// Draws `art` on `canvas` until the returned function is called.
export function showCloseup(canvas, art, { palette = GREY, still = false, fixed = false } = {}) {
  canvas.width = SIZE;
  canvas.height = SIZE;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  let timer = 0;
  let over = false;
  let clear = () => {};
  const paper = (shade = 0) => { g.fillStyle = GREY[shade]; g.fillRect(0, 0, SIZE, SIZE); };

  function flat() {
    const s = thing(art);
    const k = Math.max(1, Math.floor((SIZE - 6) / Math.max(s.width, s.height)));
    paper(3); // the sprites have dark outlines
    g.imageSmoothingEnabled = false;
    g.drawImage(s, Math.round((SIZE - s.width * k) / 2), Math.round((SIZE - s.height * k) / 2), s.width * k, s.height * k);
    recolor(g, palette, 0, true);
    canvas.dataset.drawn = 'flat';
  }

  getStage().then(({ T, renderer }) => {
    if (over) return;
    const scene = new T.Scene();
    const model = new T.Group();
    const made = [];
    for (const { shape, size, sides, shade, at, turn = [0, 0, 0], when } of MODELS[art]) {
      if (when && (when === 'fixed') !== fixed) continue;
      const geometry = SHAPES[shape](T, size, sides);
      const material = new T.MeshLambertMaterial({ color: new T.Color(shade, shade, shade), flatShading: true });
      const mesh = new T.Mesh(geometry, material);
      mesh.position.set(...at);
      mesh.rotation.set(...turn.map(rad));
      model.add(mesh);
      made.push(geometry, material);
    }
    scene.add(model, new T.AmbientLight(0xffffff, 0.9));
    // A lamp close by, not a sun: the light falls off across each face, and the
    // dots thin out with it.
    const lamp = new T.PointLight(0xffffff, 4.4, 0, 0);
    lamp.position.set(1.4, 2.2, 2);
    scene.add(lamp);
    const camera = new T.PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.set(0, Math.sin(rad(CLOSEUP.tilt)) * CLOSEUP.distance, Math.cos(rad(CLOSEUP.tilt)) * CLOSEUP.distance);
    camera.lookAt(0, 0, 0);
    clear = () => made.forEach((m) => m.dispose());
    let turn = -0.6;
    const draw = () => {
      if (renderer.getContext().isContextLost()) { clearInterval(timer); flat(); return; }
      model.rotation.y = turn;
      renderer.render(scene, camera);
      paper();
      g.drawImage(renderer.domElement, 0, 0);
      dither(g, CLOSEUP.dither);
      recolor(g, palette);
      canvas.dataset.drawn = '3d';
      turn += (Math.PI * 2 * CLOSEUP.stepMs) / (CLOSEUP.secondsPerTurn * 1000); // all the way round
    };
    draw();
    if (!still) timer = setInterval(draw, CLOSEUP.stepMs);
  }).catch(() => { if (!over) flat(); });

  return () => { over = true; clearInterval(timer); clear(); };
}

export function disposeCloseups() {
  stage?.then(({ renderer }) => { renderer.dispose(); renderer.forceContextLoss(); }).catch(() => {});
  stage = null;
}
