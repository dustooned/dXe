# Walking around (Flamingo Express)

The first slice of Chapter 2, playable as a BETA from its card (`beta: true` in
`src/chapters/registry.js`) or at `#/chapter/flamingo-express`. It opens on a page
saying it's unfinished and where the way out is. Nothing in it is saved yet.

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
| Close-up models, spin speed, tilt | `src/roam/models.js` (drawn by `closeup.js`) |
| Music: the tunes, the instruments, the player | `src/shell/toyTunes.js`, `toyVoices.js`, `toyMusic.js` |
| The chapter card's art | `scripts/make-flamingo-banner.mjs` |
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
- **Close-ups.** Looking at a thing shows it in a square frame: a three.js model
  drawn 64 pixels wide, dithered down to the area's four shades. three.js (about 136 kB
  zipped) loads the first time one is needed. Without WebGL2 the sprite is shown.
- **Music.** Title: a child's piano. Walking: the toy box plays once, then Chapter
  1's lake ambience comes in; the box starts again after a while. Placeholder tunes.
- **Fixing.** A thing with `fix` in `world.js` can be put right from its close-up,
  like the rooms before a Chapter 1 fight. A line marked `ifFixed: '<thing id>'`
  is only said if she did.
- **The phone.** She carries her father's old phone; a fight's FEELZ screen is what it
  shows. The rabbit hands it over, it buzzes before the fight, it's in the backpack.
- **The end of the demo.** Once the fish has joined, the console crashes, fails to
  restart and lands back on the title with nothing remembered.

## Changing things

Run `npm run dev`, edit, save, and it updates. `npm run test:roam` catches a
typo in a room, a sprite, a model or a tune.

| To change | Edit |
| --- | --- |
| What someone says, or where a thing stands | `world.js`: the `lines` and the `at(column, row)` |
| A room's shape | `world.js`: the `map`, one letter per tile |
| A new thing to look at | a `things` entry in `world.js`, a sprite in `art.js` (`ART`), a model in `models.js` |
| A 3D model | `models.js`: each part is a shape, a size, a place and a shade |
| How fast models turn, their tilt, chunkiness and dither | `models.js`: `CLOSEUP` |
| A sprite | `art.js`: one character is one pixel, 0 dark to 3 light |
| The white backpack | `art.js`: `backpack()` and `PACK` |
| A feeling's colors | `palettes.js`: four colors, dark to light |
| A tune | `toyTunes.js`: `E5:1` is a note and its beats |
| Kid wording in fights, the animals | `kidVoice.js` |
| The crash that ends the demo | `crashScene.js` (timing, words), `src/shell/toyCrash.js` (noises). To let the story go on instead, take `then: 'crash'` off the fish in `world.js` |
| The beta page, or taking BETA off | `betaScene.js`; `beta: true` in `registry.js` and the `beta` line in the chapter's `index.js` |
