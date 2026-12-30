# Walking around (Flamingo Express)

The first slice of Chapter 2. Open it at `#/chapter/flamingo-express`; its card
on the title screen says COMING SOON until `soon` is dropped in
`src/chapters/registry.js`. Nothing in it is saved yet.

| What | Where |
| --- | --- |
| Speeds, door timing, screen math | `src/roam/config.js` |
| Rules (no DOM; `npm run test:roam`) | `src/roam/roam.js` |
| Palettes: grey, and one per feeling | `src/roam/palettes.js` |
| Sprites and tiles, as text | `src/roam/art.js` |
| Rooms, things, doors, small talk | `src/chapters/flamingo-express/world.js` |
| The fish fight's words | `src/chapters/flamingo-express/manuscript/fish.txt` |
| Opening: bootleg emulator, title; the rabbit's toys (FEELZ) | `emulatorScene.js`, `titleScene.js`, `feelzScene.js` there |
| Kid wording for the battle's stock lines, IT/SO, the toys, the party | `src/engine/kidVoice.js` |
| Drawing, pad, keys, cinema bars | `src/scenes/roamScene.js` |

- **Color.** Everything is drawn in four greys. A room with an opponent is
  recolored to their main feeling (the MOOD most of their nodes have), and goes
  grey again once they've left with her.
- **Size.** 160 pixels across 390 = 2.4375 each, square. Rooms are 10 tiles wide
  and up to 14 tall; the rest is for thumbs. Talking closes black bars in to the
  10x8 screen.
- **Timing.** Values marked MEASURED come from the ScrollLab research as quoted
  in the brief. They have **not** been checked against its CSVs.
- **Fights** are ordinary `dialog` scenes. A thing with `battle: '<scene id>'`
  starts one after its lines, and she comes back to where she stood.
- **Party.** The three toys from the rabbit, plus everyone she has fought: each
  joins as a stuffed animal with their main feeling, which goes on her wheel. It
  happens however the fight went. To add one: a 9x9 drawing in `FRIENDS`, and
  `joins` lines on the thing in `world.js`.
- **Kid voice.** `kid.set()` while the chapter is mounted; Chapter 1 never sees it.
