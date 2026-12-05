// Powłoka gry: jeden stan gry (zadania, ekwipunek, rozmowy) i dwa widoki świata, między którymi gracz się przełącza.
//   widok z góry — swobodne chodzenie po mapie
//   widok z boku — platformówka z hakiem na linie
// Postęp, przedmioty i rozmowy są wspólne; każdy widok pamięta tylko swoje położenie gracza.

import { createGame } from './shared/game.js';
import { CHANGELOG } from './shared/changelog.js';
import { createTopdownMode } from './topdown/mode.js';
import { createPlatformerMode } from './platformer/mode.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const switchBtn = document.getElementById('btn-switch');
const helpBtn = document.getElementById('btn-help');

// Lista zmian (jeden wpis = jeden commit) — do zapamiętania, co sprawdzić
{
  const esc = s => s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  document.getElementById('changelog').innerHTML = CHANGELOG.map(e => `
    <div class="entry"><div class="when">${esc(e.date)}</div><div class="what">${esc(e.title)}</div>
    <ul>${e.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('');
}

let active = null;
// Wspólna gra pyta „świat” o miejsca, mapę itd. — odpowiada aktualny widok
const world = {
  get places() { return active.places; },
  get gossip() { return active.gossip; },
  get mapSize() { return active.mapSize; },
  drawMap: (...args) => active.drawMap(...args),
  revealPath: () => active.revealPath(),
  onModalOpen: () => active.onModalOpen(),
};
const game = createGame(world);
const modes = {
  topdown: createTopdownMode({ game, canvas, ctx }),
  platformer: createPlatformerMode({ game, canvas, ctx }),
};
const other = () => (active === modes.topdown ? modes.platformer : modes.topdown);

// Całe sterowanie jest w oknie pomocy [H], nie na stałe na ekranie
const COMMON_HELP = `C — rzemiosło<br>M — mapa (gdy ją masz)<br>Tab — zmień widok (z góry / z boku)<br>
  1–9 — wybór odpowiedzi w rozmowie, klik / Enter / Spacja — dalej, Esc — zamknij<br>H — ta pomoc`;
function openHelp() {
  game.openModal(`<h2>❓ Pomoc</h2>
    <h3>${active.name}</h3><p class="help-keys">${active.help}</p>
    <h3>Zawsze</h3><p class="help-keys">${COMMON_HELP}</p>
    <p class="hint">[H/Esc] zamknij</p>`, e => { if (e.key === 'Escape' || e.code === 'KeyH') game.closeModal(); });
}
function setMode(id) {
  active?.releaseInput();
  active = modes[id];
  canvas.className = active.canvasClass;
  switchBtn.textContent = `🔀 ${other().name}`;
  active.activate();
}
function switchMode() {
  setMode(other().id);
  game.log(`${active.name}.`);
}

// ===== Klawiatura i mysz =====
window.addEventListener('keydown', e => {
  if (e.code === 'Tab') e.preventDefault();
  if (game.isBusy()) {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) game.onKey(e);
    return;
  }
  if (!e.repeat && e.code === 'Tab') return switchMode();
  if (!e.repeat && e.code === 'KeyC') return game.openCrafting();
  if (!e.repeat && e.code === 'KeyM') return game.openMap();
  if (!e.repeat && e.code === 'KeyH') return openHelp();
  active.keyDown(e);
});
window.addEventListener('keyup', e => active.keyUp(e));
window.addEventListener('blur', () => active.releaseInput());
canvas.addEventListener('mousedown', e => { if (!game.isBusy()) active.mouseDown(e); });
canvas.addEventListener('mousemove', e => active.mouseMove(e));
canvas.addEventListener('mouseleave', () => active.mouseLeave());
canvas.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('mouseup', e => active.mouseUp(e));
switchBtn.onclick = () => { if (!game.isBusy()) switchMode(); switchBtn.blur(); };
helpBtn.onclick = () => { if (!game.isBusy()) openHelp(); helpBtn.blur(); };

// ===== Pętla =====
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  active.update(dt);
  active.render();
  game.updateHud();
  requestAnimationFrame(frame);
}

// Konsola deweloperska (F12): debug.setMode('platformer'), debug.game.addItem('gowno', 2), debug.platformer.go('klif', 20, 8)
window.debug = {
  game, S: game.S, setMode, switchMode,
  get mode() { return active.id; },
  topdown: modes.topdown.debug,
  platformer: modes.platformer.debug,
  modalButtons: () => [...document.querySelectorAll('#modal button')].map(b => b.textContent.trim()),
  click: label => [...document.querySelectorAll('#modal button')].find(b => b.textContent.includes(label)).click(),
};

setMode('topdown');
game.start('Sterowanie: [H] lub przycisk „Pomoc”.');
requestAnimationFrame(frame);
