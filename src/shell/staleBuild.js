// A page left open across a deploy still asks for the old build's lazy files
// (a room's minigame, the chapter), and those are gone: the import fails.
// Reloading picks up the new build, and the autosave puts the player back in
// the scene (main.js afterLogo). Once per minute at most, so a real outage
// (offline, server down) shows its message instead of reloading forever.
const KEY = 'dreamxtreme:stale-reload';
const WINDOW_MS = 60_000;

// true: a reload is on its way (show nothing more). false: already tried
// just now, so the caller shows its own "did not load" message.
export function reloadForNewBuild() {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < WINDOW_MS) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false; // no session storage: no loop guard, so don't auto-reload
  }
  location.reload();
  return true;
}
