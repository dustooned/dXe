// The walking-around numbers, all in one place (docs/ROAM.md).
//
// MEASURED: taken from the Link's Awakening DX timing research, as quoted in
// the Chapter 2 brief. The research CSVs were not available when this was
// written, so nothing here has been checked against them yet.
// OURS: picked by us to feel right; change freely.
export const ROAM = {
  hz: 59.7275,        // MEASURED: simulation steps per second
  maxCatchUp: 5,      // OURS: steps to run at most in one drawn frame

  tile: 16,           // MEASURED: reference pixels per tile
  cols: 10,           // MEASURED: tiles across the screen (160 reference px)
  cinemaRows: 8,      // MEASURED: the reference screen, 10x8. Talking closes the view to it

  speed: 1,           // MEASURED: px per step along one axis
  diagonal: 0.75,     // MEASURED: px per step on each axis, moving diagonally
  normalizeDiagonal: false, // true: diagonal is exactly as fast as straight
  wadeSpeed: 0.5,     // OURS: speed multiplier in shallow water
  box: { x: 3, y: 6, w: 10, h: 9 }, // OURS: her feet, inside the 16x16 sprite
  cornerPx: 5,        // OURS: how far a clipped corner slides her around it (0 = off)
  reach: 10,          // OURS: how far ahead the A button reaches

  door: {
    switchAt: 19,     // MEASURED: room changes, steps after the threshold
    placeAt: 26,      // MEASURED: she stands at the destination
    enterLock: 63,    // MEASURED: control returns, going in
    exitLock: 62,     // MEASURED: control returns, coming out
  },
  barTicks: 40,       // OURS: how long the cinema bars take to glide in (and out)
};

// How the reference screen sits in our 390x844 phone frame. The room fills the
// width, so one reference pixel is width/160 on both axes (never stretched).
// The frame is taller than the reference screen, so rooms can be up to
// `maxRows` tall, and what's left under the room is for thumbs.
export function layout(w = 390, h = 844, cfg = ROAM) {
  const scale = w / (cfg.cols * cfg.tile);
  const refH = h / scale;
  const top = 21;       // the strip the settings gear sits in
  const controls = 98;  // room for the pad and button
  const maxRows = Math.floor((refH - top - controls) / cfg.tile);
  return { scale, refH, top, maxRows, controls: refH - top - maxRows * cfg.tile };
}

// The letterbox while people talk: the view closes to 10x8 around `focusY`.
// Returns the heights of the two bars, in reference pixels.
export function cinemaBars(roomRows, focusY, cfg = ROAM) {
  const view = roomRows * cfg.tile;
  const open = Math.min(view, cfg.cinemaRows * cfg.tile);
  const top = Math.max(0, Math.min(view - open, Math.round(focusY - open / 2)));
  return { top, bottom: view - open - top, open };
}
