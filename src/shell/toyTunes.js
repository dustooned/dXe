// The notes (shell/toyMusic.js plays them). 'E5:1' is a note and its beats, '-:1'
// a rest. Every part must add up to `beats`.
const part = (text) => {
  let at = 0;
  const out = [];
  for (const [, note, len] of text.matchAll(/(\S+):([\d.]+)/g)) {
    if (note !== '-') out.push({ note, at });
    at += Number(len);
  }
  out.beats = at;
  return out;
};

// Title: slow, two hands, nothing a small hand couldn't reach.
export const TITLE_TUNE = {
  bpm: 84,
  beats: 32,
  parts: [
    part(`E5:1 D5:.5 C5:.5 G4:2    A4:1 C5:1 B4:2      E5:1 D5:.5 C5:.5 A4:1 G4:1   F4:1 A4:1 G4:2
          C5:1 D5:1 E5:1.5 G5:.5   F5:1 E5:.5 D5:.5 C5:2   A4:1 C5:1 D5:1 B4:1       C5:3 -:1`),
    part(`C3:2 G3:2   F3:2 G3:2   C3:2 A3:2   F3:2 G3:2
          C3:2 E3:2   F3:2 A3:2   F3:2 G3:2   C3:4`),
  ],
};

// Walking: setting off somewhere, on a toy box.
export const TOY_TUNE = {
  bpm: 126,
  beats: 32,
  parts: [
    part(`D5:.5 F#5:.5 A5:1 G5:.5 F#5:.5 E5:1   F#5:.5 D5:.5 B4:1 D5:2
          E5:.5 G5:.5 B5:1 A5:.5 G5:.5 F#5:1    E5:1 C5:1 A4:2
          D5:.5 F#5:.5 A5:1 G5:.5 F#5:.5 E5:1   B5:1 A5:.5 F#5:.5 G5:2
          E5:.5 F#5:.5 G5:.5 E5:.5 C5:1 E5:1    D5:3 -:1`),
    part(`D4:1 A4:1 F#4:1 A4:1   B3:1 F#4:1 D4:1 F#4:1
          E4:1 B4:1 G4:1 B4:1    C4:1 G4:1 A3:1 E4:1
          D4:1 A4:1 F#4:1 A4:1   G3:1 D4:1 B3:1 D4:1
          C4:1 G4:1 E4:1 G4:1    D4:1 A4:1 D4:2`),
  ],
};

// The first two bars, for hovering the chapter's card.
export const TOY_MOTIF = [['D5', 240], ['F#5', 240], ['A5', 480], ['G5', 240], ['F#5', 240], ['E5', 480], ['F#5', 240], ['D5', 240], ['B4', 480], ['D5', 900]];
