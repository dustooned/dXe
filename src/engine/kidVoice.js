// How a small child says it (Flamingo Express). While `kid.on`, the stock lines
// Chapter 1's battle adds around the authored ones come from here instead:
// what she tacks onto a line (sayTone.js), how it sat afterwards (reactions.js),
// the body lines (ui/feelingIcons.js) and every IT/SO popup (dialogScene.js).
// Same rule as everywhere: how it left her and what it cost, never a verdict.
// PLACEHOLDER words.
export const kid = {
  on: false,
  icons: null, // { it, so } image urls: here the voices are two charms on a keychain
  turn: 0,
  wheel: null, // the feelings she carries; exactly these are on her wheel
  joined: {}, // { [feeling]: toy } someone she met, on the wheel for a feeling she had no toy for
  set(icons) { this.on = true; this.icons = icons; this.turn = 0; this.joined = {}; this.wheel = []; },
  clear() { this.on = false; this.icons = null; this.joined = {}; this.wheel = null; },
  // Her backpack changed: put its feelings on the wheel.
  carry(party) { this.wheel = [...new Set(party.map((p) => p.emotion))]; },
  // IT and SO take turns through their own few lines.
  thought(voice) { const list = voice === 'so' ? SO : IT; return list[Math.floor(this.turn++ / 2) % list.length]; },
};

// Continues her line: its last full stop is already gone.
export const SAY = {
  Anger: { truth: ', and I stomped when I said it.', lie: ', so there.' },
  Fear: { truth: ', and I want to hold something.', lie: ', and can we stop talking now.' },
  Anxiety: { truth: ', and I said it fast so it would be over.', lie: ', so nobody has to ask me again.' },
  Trust: { truth: ', and you can keep it.', lie: ', cross my heart.' },
  Disgust: { truth: ', and it tastes like medicine.', lie: ', and I made my face stay still.' },
  Happy: { truth: ', and now my tummy is not so full.', lie: ', and look, I’m smiling.' },
  Sadness: { truth: ', and I don’t have a big voice for it.', lie: ', and I looked at my boots.' },
  Surprise: { truth: ', and oh, I said it out loud.', lie: ', and I don’t know where that came from.' },
};

export const REACT = {
  Anger: { truth: 'It came out too loud. The water jumped.', lie: 'You used your big voice so nobody would look at your little one.' },
  Fear: { truth: 'You said it with your eyes shut. When you opened them it was still said.', lie: 'You hid behind the words. They were not very tall.' },
  Anxiety: { truth: 'You had already counted all the ways it could go. There were nine.', lie: 'You ran past the true part so it couldn’t grab your sleeve.' },
  Trust: { truth: 'You gave it like half a sandwich.', lie: 'You said it the way people say things to someone who believes them.' },
  Disgust: { truth: 'You got it out, like a hair in your mouth.', lie: 'You swallowed it. It is still in there.' },
  Happy: { truth: 'It floated a bit.', lie: 'You smiled until your cheeks got tired.' },
  Sadness: { truth: 'It was a small voice. Small voices carry a long way on water.', lie: 'You said it softly, like closing a door on somebody sleeping.' },
  Surprise: { truth: 'You didn’t know you knew that.', lie: 'The words just showed up. They had their shoes on already.' },
};

export const BODY = {
  Anger: 'hot ears, stompy feet',
  Fear: 'tummy hiding behind your tummy',
  Sadness: 'heavy coat, and it’s not the coat',
  Happy: 'bubbles in your knees',
  Anxiety: 'ants in your socks',
  Disgust: 'tongue wants to leave',
  Surprise: 'eyebrows went up without you',
  Trust: 'like a blanket from the dryer',
};

const IT = [
  'Grown-ups say soon when they don’t have a number.',
  'If you don’t say it, it can’t be a true thing yet.',
  'It heard you. Everybody hears kids. They just don’t write it down.',
];
const SO = [
  'That’s what I’d say too. I’m stuffed, though.',
  'Maybe. But you’d still know it. You’d know it all day.',
  'You could hold my wing. It’s only fluff but it’s there.',
];

// Each feeling is a little animal toy: the word she uses for it, and the toy in
// one color, 9x9, as it sits on the wheel and in her backpack.
const toy = (name, art) => ({ name, rows: art.trim().split('\n') });
export const TOYS = {
  Happy: toy('GOOD DOG', `
.##...##.
####.####
#########
##.###.##
#########
#.##.##.#
#.#...#.#
..#####..
...###...`),
  Trust: toy('SAFE ELEPHANT', `
.........
##.###.##
#########
##.###.##
#########
##.###.##
....#....
....#....
....##...`),
  Fear: toy('SCARED MOUSE', `
##.....##
####.####
####.####
.#######.
.#.###.#.
.#######.
..##.##..
...###...
....#....`),
  Surprise: toy('WOW FROG', `
.##...##.
#..#.#..#
#..#.#..#
#########
#########
##.....##
##.....##
.#######.
.........`),
  Sadness: toy('SAD WHALE', `
..#.#....
...#.....
...#...##
.####..##
######.#.
#.######.
########.
.######..
.........`),
  Disgust: toy('YUCKY CAT', `
#.......#
##.....##
#########
#########
#..###..#
#########
####.####
.##.#.##.
..#####..`),
  Anger: toy('MAD BULL', `
#.......#
##.....##
.#######.
.#######.
.#.###.#.
.#######.
..#####..
..#.#.#..
..#####..`),
  Anxiety: toy('WIGGLY WORM', `
.....###.
....#.###
....#####
....####.
.........
.##...##.
####.####
##.###.##
.........`),
};

// What each toy sounds like (shell/animalVoices.js): the wheel's own notes, but
// the animal says them. ANIMAL_NOTE is the pitch the files are made at.
export const ANIMAL_NOTE = 261.63;
export const ANIMALS = {
  Happy: 'dog', Trust: 'elephant', Fear: 'mouse', Surprise: 'frog',
  Sadness: 'whale', Disgust: 'cat', Anger: 'bull', Anxiety: 'worm',
};

// The ones who come along after a fight, by scene id.
export const FRIENDS = {
  fish: toy('LATE FISH', `
.........
...##....
.#####..#
########.
#.######.
########.
.#####..#
.........
.........`),
};

// Everyone in her backpack: the toys she packed, then who has joined since.
// party: [{ emotion, friend? }]
export const partyToy = ({ emotion, friend }) => (friend ? FRIENDS[friend] : TOYS[emotion]);

// After a fight they come along, as a stuffed animal with their main feeling.
// Win or lose, truth or lie: how it went is not what decides it. A feeling she
// already carries keeps its toy on the wheel; she just has two of them now.
export const join = (party, friend, emotion) => (
  party.some((p) => p.friend === friend) ? party : [...party, { emotion, friend }]
);

// Also in the backpack: what she holds up in a fight (the battle screen is its).
export const PHONE = {
  ...toy('DADDY’S OLD PHONE', `
.#######.
.#.....#.
.#.#.#.#.
.#.....#.
.#.#.#.#.
.#..#..#.
.#.....#.
.###.###.
.#######.`),
  about: 'it can’t call. it still knows faces',
};
