import { mergeSave, HISTORY_MAX } from '../engine/runCode.js';

const KEY = 'dreamxtreme:save';

const defaultSave = {
  endingsSeen: [], // endingId()s, e.g. ['CLEAN_CUT', 'chapter-2:CLEAN_CUT']
  chaptersCompleted: [], // e.g. ['lake-ulysses']
  history: [], // finished runs on this device (engine/runCode.js runEntry), oldest first
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...defaultSave, ...JSON.parse(raw) } : { ...defaultSave };
  } catch {
    return { ...defaultSave };
  }
}

export function updateSave(patch) {
  const current = loadSave();
  const next = { ...current, ...patch };
  // Storage can be off or full (private windows, blocked site data); progress
  // just won't persist then, and the game keeps going.
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* unsaved */ }
  return next;
}

// Endings are kept per chapter: two chapters can both have a CLEAN_CUT. The
// first chapter's stay bare keys, because every save and run code out there
// already has them that way; later chapters' are 'chapter-id:KEY'.
const BARE_CHAPTER = 'lake-ulysses';
export const endingId = (chapterId, key) => (chapterId === BARE_CHAPTER ? key : `${chapterId}:${key}`);
export const hasEnding = (save, chapterId, key) => save.endingsSeen.includes(endingId(chapterId, key));

export function recordEnding(chapterId, endingKey) {
  const save = loadSave();
  return updateSave({
    endingsSeen: [...new Set([...save.endingsSeen, endingId(chapterId, endingKey)])],
    chaptersCompleted: [...new Set([...save.chaptersCompleted, chapterId])],
  });
}

// How the last run of a chapter went (endingScene.js writes it, the
// Therapist reads it back), one per chapter. Saves from before that had a
// single `lastRun`, always the first chapter's.
export function loadLastRun(chapterId) {
  const save = loadSave();
  return save.lastRuns?.[chapterId] ?? (chapterId === BARE_CHAPTER ? save.lastRun : null) ?? null;
}

export function recordLastRun(chapterId, lastRun) {
  return updateSave({ lastRuns: { ...loadSave().lastRuns, [chapterId]: lastRun } });
}

// A finished run joins this device's history (the SAVE & HISTORY page, the
// run code). Once per run: the record's file number is its id.
export function recordRun(entry) {
  const history = loadSave().history.filter((r) => r.id !== entry.id);
  return updateSave({ history: [...history, entry].slice(-HISTORY_MAX) });
}

// A run code or save file brought in (engine/runCode.js decodeRunCode data):
// merged, never replacing what's here.
export function importSave(data) {
  const next = mergeSave(loadSave(), data);
  return updateSave(next);
}

// The checkpoint: where a chapter run is and its whole state, written at the
// start of every scene (chapters call saveCheckpoint) so a crash or a closed
// tab loses at most the scene in progress. One per chapter, so starting
// another chapter never costs you this one; reaching an ending clears it.
const CHECKPOINT_KEY = 'dreamxtreme:checkpoint';

// { [chapterId]: checkpoint }. Older builds stored one bare checkpoint.
function loadCheckpoints() {
  try {
    const raw = JSON.parse(localStorage.getItem(CHECKPOINT_KEY)) ?? {};
    const all = typeof raw.chapterId === 'string' ? { [raw.chapterId]: raw } : raw;
    return Object.fromEntries(Object.entries(all).filter(([, cp]) => cp?.chapterId && cp?.sceneId && cp?.state));
  } catch {
    return {};
  }
}

// version: the chapter's CHECKPOINT_VERSION (chapters/<id>/index.js); a
// checkpoint whose version no longer matches is dropped, never resumed.
export function saveCheckpoint({ chapterId, sceneId, state, version }) {
  try {
    const all = { ...loadCheckpoints(), [chapterId]: { chapterId, sceneId, state, version, at: Date.now() } };
    localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false; // storage off or full: the game keeps going, just unsaved
  }
}

export function loadCheckpoint(chapterId) {
  return loadCheckpoints()[chapterId] ?? null;
}

// The most recent one, whichever chapter: the title's CONTINUE.
export function latestCheckpoint() {
  return Object.values(loadCheckpoints()).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))[0] ?? null;
}

export function clearCheckpoint(chapterId) {
  const all = loadCheckpoints();
  delete all[chapterId];
  try { localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(all)); } catch { /* nothing to clear */ }
}
