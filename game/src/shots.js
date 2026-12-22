// Deterministic screenshot scenes (?shot=start|play|end&seed=N): stage the
// world by stepping it with fixed inputs, then paint it twice and set
// window.__shotReady so a screenshot tool knows the frame is settled.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function drive(world, seconds, steerFn) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const t = i * STEP;
    world.step(STEP, steerFn(t));
  }
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'start') {
    return { screen: SCREEN_TITLE, best: '1st' };
  }
  if (name === 'play') {
    world.state.countdown = 0; world.state.started = true;
    // Race for ~9 seconds: hold gas, steer with the track, drift on the turns.
    drive(world, 9, (t) => {
      const k = world.state.karts[0];
      const look = world.state.track.samples[(k.sample + 26) % world.state.track.samples.length];
      const diff = Math.atan2(look.y - k.y, look.x - k.x) - k.angle;
      const wrapped = ((diff + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      return { steer: Math.max(-1, Math.min(1, wrapped * 2.2)), gas: true, brake: false, drift: Math.abs(wrapped) > 0.7, use: false };
    });
    // Give the player an item mid-race so the HUD shows it.
    world.state.karts[0].item = 'boost';
    return { screen: SCREEN_PLAY, best: '1st' };
  }
  // end: run the race until the player finishes first (scripted driving), then
  // stage the finish screen with the player in 1st.
  world.state.countdown = 0; world.state.started = true;
  const steerFn = () => {
    const k = world.state.karts[0];
    const look = world.state.track.samples[(k.sample + 26) % world.state.track.samples.length];
    const diff = Math.atan2(look.y - k.y, look.x - k.x) - k.angle;
    const wrapped = ((diff + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return { steer: Math.max(-1, Math.min(1, wrapped * 2.4)), gas: true, brake: Math.abs(wrapped) > 1.3 && Math.abs(k.speed) > 120, drift: Math.abs(wrapped) > 0.8, use: false };
  };
  world.state.karts[0].item = 'boost';
  let guard = 0;
  while (!world.state.raceOver && guard < 60 * 240) {
    if (world.state.karts[0].item) world.useItem(world.state.karts[0], 0);
    world.step(STEP, steerFn()); guard += 1;
  }
  const player = world.state.karts[0];
  if (!player.finished || player.position !== 1) {
    // Deterministic fallback: place the player just past the line in 1st.
    player.finished = true; player.position = 1; player.lap = 3;
    world.state.raceOver = true; world.state.winner = player;
    world.state.karts.forEach((k, i) => { if (k !== player) k.position = i + 1; });
    player.position = 1;
  }
  world.state.message = 'You crossed first!'; world.state.messageTimer = 4;
  return { screen: SCREEN_OVER, best: '1st' };
}
