// The close-up models: plain lists of shapes, made to be edited by hand. Save
// and look at the thing in the game (npm run dev). closeup.js draws them.

// How every close-up looks.
export const CLOSEUP = {
  size: 64,            // pixels across; smaller = chunkier
  secondsPerTurn: 9,   // one full 360
  tilt: 16,            // degrees we look down on it from
  distance: 5.2,       // further = smaller in the frame
  stepMs: 110,         // time between drawings; higher = choppier
  dither: 1,           // dots between shades: 0 = none, 1 = full
};

// A model is named after the thing's `art` in world.js. Each part:
//   shape  'box'   size [width, height, depth]
//          'tube'  size [top radius, bottom radius, length], sides
//          'ring'  size [radius, thickness], sides
//          'gem'   size [radius]                 a rough ball
//          'cone'  size [radius, height], sides
//   shade  0 (black) to 1 (white); the light and the area's palette do the rest
//   at     [x right, y up, z toward us]; a model is about 2 across, centered on 0
//   turn   [x, y, z] in degrees (optional)
//   when   'broken' or 'fixed': only shown then (optional; see `fix` in world.js)
export const MODELS = {
  bed: [
    { shape: 'box', size: [1.2, 0.3, 2.2], shade: 0.3, at: [0, -0.45, 0] },
    { shape: 'box', size: [1.15, 0.25, 2.1], shade: 1, at: [0, -0.2, 0] },
    { shape: 'box', size: [1.25, 0.3, 1.4], shade: 0.6, at: [0, -0.17, 0.4] },
    { shape: 'box', size: [0.8, 0.2, 0.4], shade: 1, at: [0, 0.02, -0.75], turn: [11, 0, 0] },
    { shape: 'box', size: [1.3, 1, 0.12], shade: 0.4, at: [0, -0.1, -1.15] },
  ],
  radio: [
    { shape: 'box', size: [1.9, 1.1, 0.6], shade: 0.55, at: [0, -0.2, 0] },
    { shape: 'tube', size: [0.38, 0.38, 0.1], sides: 8, shade: 0.03, at: [-0.45, -0.2, 0.32], turn: [90, 0, 0] },
    { shape: 'box', size: [0.65, 0.25, 0.08], shade: 1, at: [0.45, 0.05, 0.32] },
    { shape: 'tube', size: [0.11, 0.11, 0.14], sides: 6, shade: 1, at: [0.25, -0.45, 0.34], turn: [90, 0, 0] },
    { shape: 'tube', size: [0.11, 0.11, 0.14], sides: 6, shade: 1, at: [0.65, -0.45, 0.34], turn: [90, 0, 0] },
    // The aerial: folded over, or stood up.
    { shape: 'tube', size: [0.04, 0.04, 0.4], sides: 4, shade: 1, at: [0.75, 0.5, 0], when: 'broken' },
    { shape: 'tube', size: [0.04, 0.04, 0.7], sides: 4, shade: 1, at: [0.98, 0.45, 0], turn: [0, 0, 40], when: 'broken' },
    { shape: 'tube', size: [0.04, 0.04, 0.8], sides: 4, shade: 1, at: [0.75, 0.7, 0], when: 'fixed' },
    { shape: 'gem', size: [0.09], shade: 1, at: [0.75, 1.12, 0], when: 'fixed' },
  ],
  // What falls out of the radio.
  key: [
    { shape: 'ring', size: [0.42, 0.13], sides: 8, shade: 0.6, at: [-0.75, 0, 0] },
    { shape: 'box', size: [1.35, 0.2, 0.16], shade: 0.6, at: [0.3, 0, 0] },
    { shape: 'box', size: [0.17, 0.42, 0.14], shade: 0.8, at: [0.88, -0.25, 0] },
    { shape: 'box', size: [0.17, 0.3, 0.14], shade: 0.8, at: [0.55, -0.2, 0] },
  ],
  // Only the mat, and two clean shapes where the boots used to dry.
  mat: [
    { shape: 'box', size: [2.1, 0.12, 1.5], shade: 0.35, at: [0, -0.1, 0] },
    { shape: 'box', size: [0.42, 0.04, 0.62], shade: 1, at: [-0.4, -0.02, 0.15] },
    { shape: 'box', size: [0.42, 0.04, 0.62], shade: 1, at: [0.4, -0.02, 0.15] },
    { shape: 'tube', size: [0.21, 0.21, 0.04], sides: 6, shade: 1, at: [-0.4, -0.02, -0.3] },
    { shape: 'tube', size: [0.21, 0.21, 0.04], sides: 6, shade: 1, at: [0.4, -0.02, -0.3] },
  ],
  mailbox: [
    { shape: 'box', size: [0.2, 1.2, 0.2], shade: 0.35, at: [0, -0.8, 0] },
    { shape: 'box', size: [0.76, 0.45, 1.5], shade: 0.55, at: [0, 0, 0] },
    { shape: 'tube', size: [0.38, 0.38, 1.5], sides: 8, shade: 0.55, at: [0, 0.22, 0], turn: [90, 0, 0] },
    { shape: 'box', size: [0.6, 0.4, 0.06], shade: 1, at: [0, 0.03, 0.76] },
    { shape: 'tube', size: [0.3, 0.3, 0.06], sides: 8, shade: 1, at: [0, 0.23, 0.76], turn: [90, 0, 0] },
    { shape: 'box', size: [0.08, 0.7, 0.1], shade: 1, at: [0.44, 0.5, 0.1] },
    { shape: 'box', size: [0.08, 0.26, 0.4], shade: 1, at: [0.44, 0.76, 0.26] },
  ],
  float: [
    // Half flat: a thin ring with its head down...
    { shape: 'ring', size: [0.8, 0.17], sides: 9, shade: 0.45, at: [0, -0.55, 0], turn: [90, 0, 0], when: 'broken' },
    { shape: 'tube', size: [0.12, 0.16, 0.7], sides: 5, shade: 0.45, at: [-0.98, -0.25, 0], turn: [0, 0, 40], when: 'broken' },
    { shape: 'gem', size: [0.24], shade: 0.45, at: [-1.22, -0.1, 0], when: 'broken' },
    { shape: 'cone', size: [0.11, 0.4], sides: 4, shade: 0.12, at: [-1.4, -0.3, 0], turn: [0, 0, 160], when: 'broken' },
    // ...or full of air.
    { shape: 'ring', size: [0.75, 0.32], sides: 9, shade: 0.45, at: [0, -0.45, 0], turn: [90, 0, 0], when: 'fixed' },
    { shape: 'tube', size: [0.15, 0.2, 0.9], sides: 5, shade: 0.45, at: [-0.8, 0.15, 0], turn: [0, 0, -9], when: 'fixed' },
    { shape: 'gem', size: [0.29], shade: 0.45, at: [-0.8, 0.7, 0], when: 'fixed' },
    { shape: 'cone', size: [0.13, 0.45], sides: 4, shade: 0.12, at: [-1.1, 0.56, 0], turn: [0, 0, 126], when: 'fixed' },
    { shape: 'cone', size: [0.22, 0.45], sides: 4, shade: 1, at: [0.98, -0.15, 0], turn: [0, 0, -40], when: 'fixed' },
  ],
};
