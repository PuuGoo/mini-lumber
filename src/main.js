import { WorldScene } from './world/worldScene.js';
import { GameSimulation } from './game/simulation.js';
import { GameHUD } from './ui/hud.js';

const canvas = document.getElementById('game-canvas');
const worldLabels = document.getElementById('world-labels');
const hudLayer = document.getElementById('hud-layer');
const modalLayer = document.getElementById('modal-layer');
const toastLayer = document.getElementById('toast-layer');

let hud = null;
const world = new WorldScene(canvas, worldLabels, (interactData) => {
  if (hud) hud.handleWorldInteract(interactData);
});
const sim = new GameSimulation(world.particles);
world.resize();

hud = new GameHUD(sim, world, hudLayer, modalLayer, toastLayer);

let lastTime = performance.now();
let elapsed = 0;
let uiTimer = 0;

function animate(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  elapsed += dt;

  sim.update(dt);
  world.render(sim, dt, elapsed);

  uiTimer += dt;
  if (uiTimer >= 0.14) {
    uiTimer = 0;
    hud.refreshHUD();
    if (hud.activeModal && ['orders', 'workshop', 'boost', 'chests', 'empire'].includes(hud.activeModal.type)) {
      hud.renderModal();
    }
  }

  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
window.addEventListener('beforeunload', () => sim.saveGame());
