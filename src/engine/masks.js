// Masks: a node whose NPC shows one feeling (manuscript MASK:) over the real
// one (MOOD:). This file is the rules and the words; the look is
// ui/portraitGlitch.js (the portrait's bad signal) and ui/oscilloscope.js (the
// line behind it), which share the beat below so they slip together.
//
// A mask comes off, in front of you, when your answer lands and either
//   felt     you answered holding the feeling they're really in
//   pushed   your answer wore their guard down to MASK_SLIP_AT
// Anything else and it simply holds: no buzzer, no comment.
import { MASK_SLIP_AT } from './delivery.js';

// Every `every` ms the real feeling shows through for `ms` (`edgeMs` if the
// FEELZ check-in left you on edge, engine/checkIn.js).
export const MASK_BEAT = { every: 2200, ms: 880, edgeMs: 1320 };
export function maskShowing(now, onEdge = false) {
  return now % MASK_BEAT.every < (onEdge ? MASK_BEAT.edgeMs : MASK_BEAT.ms);
}

// Is this node still wearing its mask? `guard` is undefined for an NPC without one.
export function wearsMask(node, guard) {
  if (!node?.mask || !node.mood || node.mask === node.mood) return false;
  return guard === undefined || guard > MASK_SLIP_AT;
}

// What your answer did to the mask: 'felt', 'pushed' or null (it held).
// Caught contradicting yourself, they close up: it holds.
export function unmaskCause(node, { emotion, guard, guardAfter = guard, caught = false }) {
  if (caught || !wearsMask(node, guard)) return null;
  if (emotion === node.mood) return 'felt';
  return wearsMask(node, guardAfter) ? null : 'pushed';
}

// The words, by who it is and the feeling they're wearing. Never name either.
//   found   on the card, while you hold the feeling they're really in
//   truth / lie   it came off because you felt it with them, by how you answered
//   pushed  it came off because their guard wore down
const LINES = {
  // His tutorial (outro TRYFEEL {mask:}): finding it is all it takes there.
  THERAPIST: {
    Happy: {
      found: "The 'fine' holds. His eyes don't.",
      truth: "You felt it with him. The 'fine' comes down.",
      lie: "You felt it with him. The 'fine' comes down.",
      pushed: "That got past the 'fine'.",
    },
  },
  DEBORAH: {
    Happy: {
      found: "The smile holds. Her eyes don't.",
      truth: 'You felt it with her, and you said so. The smile comes down.',
      lie: 'You felt it with her, and let it go by. The smile comes down anyway.',
      pushed: 'That got past the smile.',
    },
  },
  RWANDA: {
    Anger: {
      found: "Her voice is sharp. Her hands aren't.",
      truth: 'You felt it with her, and you said so. The edge goes out of her voice.',
      lie: 'You felt it with her, and let it go by. The edge goes anyway.',
      pushed: 'That got past the edge in her voice.',
    },
  },
  SAMUN: {
    Happy: {
      found: "The grin holds. His eyes don't.",
      truth: 'You felt it with him, and you said so. The grin lets go.',
      lie: 'You felt it with him, and let it go by. The grin lets go anyway.',
      pushed: 'That got past the grin.',
    },
    Anger: {
      found: "He's still snapping. His eyes aren't.",
      truth: 'You felt it with him, and you said so. He runs out of snap.',
      lie: 'You felt it with him, and let it go by. He runs out of snap anyway.',
      pushed: 'That got past the snapping.',
    },
  },
  RICK: {
    Anger: {
      found: "The jaw stays set. His eyes don't.",
      truth: 'You felt it with him, and you said so. The jaw unlocks.',
      lie: 'You felt it with him, and let it go by. The jaw unlocks anyway.',
      pushed: 'That got past the jaw.',
    },
  },
};
const PLAIN = {
  found: 'The face holds. Something under it moves.',
  truth: 'You felt it with them, and you said so. The face lets go.',
  lie: 'You felt it with them, and let it go by. The face lets go anyway.',
  pushed: 'That got past the face.',
};
export const hasMaskLines = (npc, mask) => !!LINES[npc]?.[mask];
// `side` ('truth' | 'lie') only matters for 'felt'.
export function maskLine(npc, mask, what, side) {
  const set = LINES[npc]?.[mask] ?? PLAIN;
  return what === 'felt' ? set[side === 'lie' ? 'lie' : 'truth'] : set[what];
}
