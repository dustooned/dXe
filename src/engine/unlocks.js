// Feeling unlocks — filling the FEELZ wheel. Each NPC can give the player
// one feeling, the first on their list the player doesn't have yet, at the
// moment the player turns toward one of their bids (a shared moment: you
// feel what they feel). Lists are ordered so every class can reach 7 of 8
// by turning toward all four NPCs; the 8th, Trust, is earned separately
// (engine/trust.js).
//
//   Guns     (Anger/Fear/Sadness)      Disgust, Happy, Surprise, Anxiety
//   Bible    (Anxiety/Disgust/Fear)    Sadness, Anger, Happy, Surprise
//   Crystals (Happy/Anxiety/Surprise)  Sadness, Anger, Fear, Disgust
import { emotionsForClass } from './loadout.js';

export const GIFTS = {
  // The tutorial demo: a head start, not part of the per-class math above.
  THERAPIST: ['Surprise', 'Sadness', 'Anxiety'],
  DEBORAH: ['Sadness', 'Disgust', 'Fear'],
  RWANDA: ['Anger', 'Happy'],
  SAMUN: ['Happy', 'Surprise', 'Fear'],
  RICK: ['Fear', 'Anxiety', 'Anger', 'Surprise', 'Disgust'],
};

// The feeling this NPC would give right now, or null (already gave one, or
// the player has everything on their list).
export function giftFor(npc, state) {
  if (state.giftedBy?.[npc]) return null;
  const have = emotionsForClass(state.loadout, state.unlocked ?? []);
  return (GIFTS[npc] ?? []).find((e) => !have.includes(e)) ?? null;
}

// Why it's yours, said as it comes loose from them (ui/feelingGift.js), by how
// you turned toward them. A picture stands for the feeling; no line names one.
export const GIFT_LINES = {
  THERAPIST: { truth: 'You let someone hear it. Something came back with you.' },
  DEBORAH: {
    truth: 'You stayed with her. Some of it came with you.',
    lie: 'You let her keep the easy version. Some of the rest came with you.',
  },
  RWANDA: { truth: "You didn't flinch. Some of hers came with you." },
  SAMUN: {
    truth: "You didn't look away. Some of his came with you.",
    lie: "You let him have the joke. Some of what's under it came with you.",
  },
  RICK: {
    truth: 'You held still for him. Some of his came with you.',
    lie: "You let him save face. Some of what's behind it came with you.",
  },
};
export function giftLine(npc, side) {
  const set = GIFT_LINES[npc];
  return set?.[side] ?? set?.truth ?? 'You stayed. Some of it came with you.';
}

// New feelings wait in line for their entrance on the wheel, one a card, and
// the line outlives the encounter: one given on someone's last card arrives
// with the next person. [{ emotion, from: [npc, ...] }]. Two names is Trust.
// (Saves from before 2026-12-16 hold a bare feeling name, or null.)
export function waitingFeelings(state) {
  return [].concat(state.pendingFresh ?? []).map((f) => (typeof f === 'string' ? { emotion: f, from: [] } : f));
}

// The tag under the wheel once it lands, or '' if nobody is on record.
export function giftTagText(from = []) {
  if (!from.length) return '';
  return from.length > 1 ? `${from.join(' + ')} LET YOU IN` : `FROM ${from[0]}`;
}
