// How you're seeing people right now, from your own meters. The look is
// ui/portraitGlitch.js: each low meter spoils their picture in its own way, so
// you can tell what's wrong with you by how they look.
//
//   fog      Wi-Fi (lucidity): bent, full of static, the hidden color half lost
//   clock    Integrity: your own feeling leaks into their picture (projection:
//            you've lost track of what's yours and what's theirs)
//   battery  Stability: dim, and the hidden color is faint and can't climb
//
// One at a time: the lowest wins, so it never turns to mush.
import { FOG_WIFI } from './contacts.js';

export const CLOCK_SLIPS = 4; // under this, your color leaks in
export const TIRED_AT = 3;    // under this (the battery's red), too tired to take them in

export function sightOf(state) {
  const low = [
    ['fog', state?.lucidity ?? 5, FOG_WIFI],
    ['clock', state?.integrity ?? 5, CLOCK_SLIPS],
    ['battery', state?.stability ?? 5, TIRED_AT],
  ].filter(([, v, under]) => v < under);
  if (!low.length) return null;
  return low.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
}

// The card's line the first time each one happens in a run.
export const SIGHT_LINES = {
  fog: 'Your Wi-Fi is low. People come through blurry. Pick a feeling.',
  clock: 'Your clock is slipping. Some of that color is yours. Pick a feeling.',
  battery: 'Your battery is low. People come through dim. Pick a feeling.',
};
