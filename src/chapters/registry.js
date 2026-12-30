// Every chapter, in play order. The chapter select (main.js renderMenu) draws
// one card per entry; its place in this list is its number on the card.
// Adding a chapter is one entry here. `soon: true` is a card for a chapter
// that isn't out yet: it needs only a title.
export const CHAPTERS = {
  'lake-ulysses': {
    title: 'Truth Debt: Lake Ulysses',
    load: () => import('./lake-ulysses/index.js'),
    // The chapter card's panning background (renderMenu): a vertical sheet
    // of seamless tiles (see scripts/import-gm-title.mjs), tinted. PLACEHOLDER:
    // the title screen's lake until this chapter has its own art.
    banner: { src: '/assets/shared/title/spr_title_bg.png', frames: 7, tile: [500, 288], tint: '#1f8a8a' },
    // Where 'skip the story' starts a returning player.
    skipTo: 'feelz-launch',
    // Its endings, shallow to deep: the card shows which you've reached, the
    // rest as ? (a reason to go back and go under).
    endings: [['CLEAN_CUT', 'CLEAN CUT'], ['FUNCTIONAL_MASK', 'FUNCTIONAL MASK'], ['COLLAPSE', 'COLLAPSE'], ['LIVING_LIE', 'LIVING LIE']],
    // Hovering its card: the lake's ambience, low, and a few watery notes.
    ambience: { src: '/assets/lake-ulysses/audio/lk_01.mp3' },
  },
  // In the works, name included. The card can't be tapped yet; what exists so
  // far opens at #/chapter/flamingo-express. Drop `soon` to release it.
  'flamingo-express': { title: 'Flamingo Express', soon: true, load: () => import('./flamingo-express/index.js') },
};

// The title's ENTER / NEW GAME starts here.
export const FIRST_CHAPTER = Object.keys(CHAPTERS)[0];

// A chapter's card status, from the save and its checkpoint. `upNext` is the
// first playable chapter not finished yet, once anything has been finished.
export function chapterStatus(chapterId, save, checkpoint, chapters = CHAPTERS) {
  if (chapters[chapterId].soon) return 'COMING SOON';
  if (checkpoint) return 'IN PROGRESS';
  if (save.chaptersCompleted.includes(chapterId)) return 'PLAYED';
  const next = Object.keys(chapters).find((id) => !chapters[id].soon && !save.chaptersCompleted.includes(id));
  return save.chaptersCompleted.length && next === chapterId ? 'UP NEXT' : 'NEW';
}

// The one card drawn big: the run in progress, else the first unplayed
// chapter, else the last playable one.
export function featuredChapter(save, latestCheckpoint, chapters = CHAPTERS) {
  const playable = Object.keys(chapters).filter((id) => !chapters[id].soon);
  if (playable.includes(latestCheckpoint?.chapterId)) return latestCheckpoint.chapterId;
  return playable.find((id) => !save.chaptersCompleted.includes(id)) ?? playable.at(-1);
}
