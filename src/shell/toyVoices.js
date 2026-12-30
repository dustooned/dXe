// The two instruments: (ctx, out, frequency, when). shell/toyMusic.js, and the
// chapter card's motif (audio.js startChapterPreview).

// partials: [multiple of the note, loudness, seconds to die away]
function strike(ctx, out, f, at, peak, partials, attack) {
  for (const [mult, amp, ring] of partials) {
    const osc = ctx.createOscillator();
    osc.frequency.value = f * mult;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak * amp, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + ring);
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + ring + 0.05);
    osc.onended = () => g.disconnect();
  }
}
// A small upright, one finger at a time.
export function pianoNote(ctx, out, f, at) {
  strike(ctx, out, f, at, 0.085, [[1, 1, 1.9], [2, 0.38, 1.1], [3, 0.14, 0.6], [4.02, 0.06, 0.35]], 0.006);
}
// Tines on a comb: almost no attack, a bright ping over the note.
export function boxNote(ctx, out, f, at) {
  strike(ctx, out, f, at, 0.06, [[1, 1, 1.5], [4.01, 0.3, 0.5], [9.3, 0.07, 0.12]], 0.002);
}
