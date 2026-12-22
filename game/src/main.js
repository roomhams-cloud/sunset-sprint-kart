// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. Screens: title, play,
// paused and race over.
// ?seed=N fixes the item draws. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOOST, EVENT_HIT, EVENT_ITEM, EVENT_LAP } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_USE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return window.localStorage.getItem(BEST_KEY) || ''; } catch { return ''; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, value); } catch { /* private windows */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }
  function startGame() {
    world.reset(); accumulator = 0; screen = SCREEN_PLAY; audio.unlock();
    announce('Racing. 3 laps, first across the line wins.');
  }
  function endGame() {
    screen = SCREEN_OVER;
    const player = world.state.karts[0];
    if (player.finished && player.position === 1) saveBest('1st');
    announce(`Race over. You finished ${player.position} of 4.`);
  }
  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_USE && screen === SCREEN_PLAY) {
      const player = world.state.karts[0];
      if (player.item) { world.useItem(player, 0); audio.boost(); }
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Racing.'); }
  }
  function step() {
    if (screen === SCREEN_TITLE) return;
    const drive = input.drive();
    const events = world.step(STEP, drive);
    if (events & EVENT_ITEM) audio.pickup();
    if (events & EVENT_BOOST) audio.boost();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_LAP) audio.lap();
    if (world.state.raceOver) endGame();
    audio.engine(world.state.karts[0].speed, world.state.karts[0].boost > 0);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(); accumulator -= STEP;
      }
    } else accumulator = 0;
    renderer.draw(world.state, screen, best);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot); else runGame();
