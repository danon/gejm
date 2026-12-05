// Powłoka gry: jeden stan gry (zadania, ekwipunek, rozmowy) i dwa widoki świata, między którymi gracz się przełącza.
//   widok z góry — swobodne chodzenie po mapie
//   widok z boku — platformówka z hakiem na linie
// Postęp, przedmioty i rozmowy są wspólne; każdy widok pamięta tylko swoje położenie gracza.

import { createGame } from './shared/game.js';
import { CHANGELOG } from './shared/changelog.js';
import { createTopdownMode } from './topdown/mode.js';
import { createPlatformerMode } from './platformer/mode.js';
import { setupTouch, wantsTouch } from './touch.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const switchBtn = document.getElementById('btn-switch');
const helpBtn = document.getElementById('btn-help');

// ?dev w adresie — tryb developerski: lista zmian i przedmioty na start
const DEV = new URLSearchParams(location.search).has('dev');

// Lista zmian (jeden wpis = jeden commit) — do zapamiętania, co sprawdzić
if (DEV) {
  document.getElementById('changelog-box').hidden = false;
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
const TOUCH_HELP = {
  topdown: `Gałka — ruch (też po skosie)<br>Przytrzymaj palec na planszy — idź w tamtą stronę<br>
    🏃 Bieg — przytrzymaj (zużywa energię)<br>✋ Akcja — rozmowa, kopanie, zrywanie z drzew`,
  platformer: `Gałka — ruch; w górę / w dół — drabiny, schody, lina<br>⬆️ Skok (gałka w dół + skok — zeskok z półki)<br>
    🏃 Bieg — przytrzymaj<br>✋ Akcja — rozmowa, kopanie<br>Stuknij w planszę albo ➰ Hak — rzuć hak (gdy masz linę); skok — puść`,
  common: 'Przyciski pod planszą: rzemiosło, mapa, zmiana widoku, pomoc.<br>W rozmowie stukaj w odpowiedzi i „Dalej”.',
};
let touch = false;
function openHelp() {
  game.openModal(`<h2>❓ Pomoc</h2>
    <h3>${active.name}</h3><p class="help-keys">${touch ? TOUCH_HELP[active.id] : active.help}</p>
    <h3>Zawsze</h3><p class="help-keys">${touch ? TOUCH_HELP.common : COMMON_HELP}</p>
    <p class="hint">[H/Esc] zamknij</p>`, e => { if (e.key === 'Escape' || e.code === 'KeyH') game.closeModal(); }, { close: true });
}
function setMode(id) {
  active?.releaseInput();
  active = modes[id];
  canvas.className = active.canvasClass;
  document.body.dataset.mode = active.id;   // przyciski dotykowe zależą od widoku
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
// Zdarzenia wskaźnika obsługują i mysz, i palec (przytrzymanie palca na planszy = przytrzymana mysz)
canvas.addEventListener('pointerdown', e => { if (!game.isBusy()) active.mouseDown(e); });
canvas.addEventListener('pointermove', e => active.mouseMove(e));
canvas.addEventListener('pointerleave', () => active.mouseLeave());
canvas.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('pointerup', e => active.mouseUp(e));
window.addEventListener('pointercancel', e => active.mouseUp(e));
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

if (wantsTouch()) { touch = true; setupTouch(document.getElementById('touch')); }
if (DEV) {
  // Tryb developerski: od razu dwa gówna, lina, łopata i małpka
  game.addItem('gowno', 2);
  game.addItem('lina'); game.S.taken.add('lina');
  game.addItem('lopata');
  game.addItem('malpka');
}
setMode('topdown');
game.start(touch ? 'Sterowanie: przycisk „Pomoc”.' : 'Sterowanie: [H] lub przycisk „Pomoc”.');
if (DEV) game.log('Tryb developerski: masz dwa gówna, linę, łopatę i małpkę.');
requestAnimationFrame(frame);
