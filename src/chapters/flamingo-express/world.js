// The two places so far. Tiles (roam/art.js draws them, roam/roam.js walks them):
//   . floor   # wall   w window (W outside)   D doorway   R roof   H house front
//   p porch   f railing   P steps   s shallow water   ~ deep water   T top of a bush
// Positions are reference pixels, 16 to a tile.
//
// The voice, all PLACEHOLDER: everyone talks like a small child, and what they
// notice is serious. Short words, plain facts, no lesson at the end. The
// narrator reads the scene off a storybook page. IT (plastic) and SO (plushie)
// are the two flamingos on her keychain. RABBIT is
// her first toy, who is the Therapist here: counts things, means well.
const at = (c, r) => ({ x: c * 16, y: r * 16 });
const says = (who) => (text) => ({ who, text });
const N = says('NARRATOR');
const G = says('THE GIRL');
const IT = says('IT');
const SO = says('SO');
const F = says('FISH');
const R = says('RABBIT');
const P = says('PHONE'); // Daddy's old one: why a fight looks like a FEELZ screen

export const WORLD = {
  start: { room: 'house', ...at(3, 4), facing: 'down' },
  rooms: {
    house: {
      story: [
        N('Once there was a house, and it was mostly still one. The lake had come up to the porch and stopped to think.'),
        N('In the house lived a girl, who was small, and a keychain, which was smaller.'),
        IT('Daddy said back by lunch. He didn’t say which lunch.'),
        G('Then it can still be true.'),
        SO('Press A if you want us. We’re on your zipper.'),
      ],
      keychain: [
        [G('Do you think he’s lost?'), IT('He knows where he is. It’s us who don’t.'), SO('That’s a kind of lost you do from home.')],
        [SO('I don’t mind waiting. I’m stuffed with it.'), IT('I’m hollow. I hear everything twice.')],
      ],
      map: [
        '##########',
        '##w####w##',
        '#........#',
        '#........#',
        '#........#',
        '#........#',
        '#........#',
        '#........#',
        '#........#',
        '####D#####',
      ],
      things: [
        { id: 'bed', art: 'bed', ...at(1, 2), w: 16, h: 32, lines: [G('I sleep in my raincoat now.'), SO('In case the bed goes somewhere.')] },
        { id: 'rabbit', art: 'rabbit', ...at(4, 2), w: 16, h: 22,
          lines: [
            R('I counted the windows. Two. That’s how many there were.'),
            G('I’m going to go find Daddy.'),
            R('The door’s locked. He put the key somewhere we’d hear it.'),
          ],
          after: [R('I’m looking after the house. It hasn’t done anything yet.'), G('Will you be lonely?'), R('I’ll write it down if I am.')] },
        { id: 'radio', art: 'radio', ...at(6, 2), w: 32, h: 13, lines: [{ who: 'RADIO', text: '...stay on your roof... help is coming... stay on your...' }, G('It says that every day.'), IT('It’s not a person. It’s a person from before.')],
          fix: {
            hint: SO('Its ear is bent. You could stand it up.'),
            done: { who: 'RADIO', text: '...help is coming... this message was recorded in June...' },
            after: [G('It’s clearer now.'), IT('Clearer isn’t always the nice one.')],
            // Something falls out, and she's off before anyone can say so.
            finds: [
              { ...N('Something small fell out of the back of the radio. It was the key to the front door.'), show: 'key' },
              G('I’m going to go find Daddy.'),
            ],
            // Where her feet take her, one side at a time, and who stops her.
            walk: [{ y: 72 }, { x: 64 }, { y: 134 }],
            then: { id: 'rabbit', ...at(4, 2), w: 16, h: 22, battle: 'feelz', lines: [
              R('Hold on.'),
              G('I’ve got the key.'),
              R('You’ve got a key. You’ll need friends, too. And help.'),
              G('Who?'),
              R('Let’s find out. Three of them can go. I can’t get wet.'),
              R('And take Daddy’s old phone. It can’t call. It still knows faces.'),
            ] },
          } },
        { id: 'boots', art: 'mat', ...at(7, 7), w: 16, h: 16, lines: [G('This is where Daddy’s boots go.'), SO('It’s keeping the place.')] },
      ],
      doors: [{ id: 'house-out', ...at(4, 9), w: 16, h: 16, approach: 'down', kind: 'exit', to: 'yard', spawn: { ...at(4, 3), facing: 'down' },
        needs: 'rabbit', wait: [G('It’s locked.'), IT('Doors do that when they’re worried.'), SO('The radio’s been rattling. Radios don’t rattle.')] }],
    },
    yard: {
      story: [
        N('Outside, the yard had gone under the water to see what it was like down there. It had not come back up to say.'),
        IT('It’s very big for a puddle.'),
        G('It’s only big because it’s everybody’s.'),
      ],
      keychain: [
        [G('Is it deep?'), IT('It’s as deep as what’s under it.'), SO('The swings are under it.')],
        [SO('If we go, who will be home when he’s home?'), G('I’ll leave the light on. It can be me.')],
      ],
      map: [
        'RRRRRRRRRR',
        'RRRRRRRRRR',
        'HHWHDHHWHH',
        'pppppppppp',
        'pppppppppp',
        'ffffPPffff',
        'ssssssssss',
        'ssssssssss',
        'ssssssssss',
        'T~ssssss~~',
        '~~~ssss~~~',
        '~~~~~~~~~~',
        '~~~~~~~~~~',
        '~~~~~~~~~~',
      ],
      things: [
        { id: 'mailbox', art: 'mailbox', ...at(1, 7), w: 16, h: 16, lines: [G('The flag is up.'), IT('That means somebody wanted to tell somebody something.')] },
        { id: 'float', art: 'float', ...at(7, 10), w: 32, h: 32, lines: [SO('She looks like us, but with room.'), G('She’s half out of air.'), IT('So is everybody.')],
          fix: {
            hint: SO('There’s a little tube. You’ve got some breath.'),
            done: N('It took all the breath she had, and then some she was saving. The flamingo sat up and looked around.'),
            after: [SO('She’s got her whole neck back.'), G('She can hold me. I checked with my hand.')],
          } },
        { id: 'fish', art: 'fish', ...at(4, 11), w: 32, h: 32, battle: 'fish', hideIf: 'fish',
          lines: [
            N('There was a fish in the yard. It was a large fish, and it had the look of somebody who has been told to wait there.'),
            F('You’re standing in my lake.'),
            G('You’re swimming in my yard.'),
            F('Oh. Then one of us is very late.'),
            { ...F('You gave the pink one her air back. I saw that.'), ifFixed: 'float' },
            P('BZZ. FEELZ: 1 big feeling, very close. Hold me up?'),
            G('Stay there, fish. The phone wants to look at you.'),
          ],
          // Said on the way back from the fight, already in the backpack.
          joins: [
            N('The fish was smaller out of the water, and had stitches. It got into the backpack by itself.'),
            F('He had a flashlight. He went past the stop sign.'), G('Did he stop?'), F('Nobody stops. It’s under the water.'),
            G('Then I’ll need to go under the'),
          ],
          then: 'crash' }, // the demo ends here, mid-word
      ],
      doors: [{ id: 'house-in', ...at(4, 2), w: 16, h: 16, approach: 'up', kind: 'enter', to: 'house', spawn: { ...at(4, 8), facing: 'up' } }],
    },
  },
};
