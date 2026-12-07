// History page (About → OVERVIEW & HISTORY): the making of the game, told in
// phases with short hand-picked excerpts. Content lives in historyData.js.
//
// Layout: phases sharing a `when` sit under one era chip (so "Before 2026"
// isn't repeated), each phase is a square node on the timeline rule, and the
// rule ends on a "still being made" cap. BACK sits at the top and the bottom
// so a long scroll is never a trap.
import { INTRO, PHASES } from './historyData.js';

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

function phaseEl(p) {
  const li = el('li', 'dx-history__event');
  li.append(
    el('h3', 'dx-history__name', p.title),
    el('p', 'dx-text dx-history__body', p.text),
  );
  if (p.excerpt) {
    const q = el('blockquote', 'dx-history__quote');
    q.append(
      el('p', 'dx-text', `"${p.excerpt.quote}"`),
      el('p', 'dx-text dx-history__source', `— ${p.excerpt.source}`),
    );
    li.appendChild(q);
  }
  if (p.then || p.now) {
    const tn = el('dl', 'dx-history__thennow');
    if (p.then) tn.append(el('dt', 'dx-history__tag', 'THEN'), el('dd', 'dx-text dx-history__then', p.then));
    if (p.now) tn.append(el('dt', 'dx-history__tag dx-history__tag--now', 'NOW'), el('dd', 'dx-text', p.now));
    li.appendChild(tn);
  }
  if (p.image) {
    const img = el('img', 'dx-history__img');
    img.src = p.image.src;
    img.alt = p.image.alt ?? '';
    li.appendChild(img);
  }
  return li;
}

export function renderHistory(stage, { back }) {
  const screen = el('div', 'dx-screen dx-history');
  const backBtn = (cls) => {
    const b = el('button', `dx-btn ${cls}`, 'BACK');
    b.addEventListener('click', back);
    return b;
  };

  screen.append(
    backBtn('dx-history__back'),
    el('h2', 'dx-title', 'THE MAKING OF'),
    el('p', 'dx-text dx-history__intro', INTRO),
  );

  const list = el('ol', 'dx-history__timeline');
  let era = null;
  for (const p of PHASES) {
    if (p.when !== era) {
      era = p.when;
      const head = el('li', 'dx-history__era');
      head.appendChild(el('span', 'dx-history__chip', era.toUpperCase()));
      list.appendChild(head);
    }
    list.appendChild(phaseEl(p));
  }
  const cap = el('li', 'dx-history__end');
  cap.appendChild(el('span', 'dx-history__chip dx-history__chip--open', 'STILL BEING MADE'));
  list.appendChild(cap);

  screen.append(list, backBtn(''));
  stage.appendChild(screen);
  screen.scrollTop = 0;
}
