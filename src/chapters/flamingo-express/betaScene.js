// Before anything else: this chapter isn't finished, and how to get out of it.
import '../../scenes/roam.css';

export function mount(stageEl, scene, { onComplete, exit }) {
  const el = document.createElement('div');
  el.className = 'dx-beta';
  el.innerHTML = `
    <h2 class="dx-title">CONTINUE PLAYING BETA?</h2>
    <p class="dx-text">Flamingo Express isn't finished. The art, words and music are placeholders, and the demo gives out after the first fight. It's meant to.</p>
    <p class="dx-text">It doesn't save yet. If you leave, it starts over.</p>
    <p class="dx-text dx-beta__gear"><span aria-hidden="true">▲</span>Tap the gear up there any time to RESTART CHAPTER or QUIT TO TITLE.</p>
    <button type="button" class="dx-btn">PLAY THE BETA</button>
    <button type="button" class="dx-btn">BACK TO CHAPTERS</button>`;
  const [play, back] = el.querySelectorAll('button');
  play.addEventListener('click', () => onComplete(), { once: true });
  back.addEventListener('click', () => exit(), { once: true });
  stageEl.appendChild(el);
  play.focus({ preventScroll: true });
  return () => { stageEl.innerHTML = ''; };
}
