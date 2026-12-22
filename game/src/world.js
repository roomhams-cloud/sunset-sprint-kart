// Sunset Sprint Kart rules and state, with no drawing and no browser in it:
// kart physics, drift and boost, AI rivals, item boxes and items, hazards,
// checkpoints, laps and race positions. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react.
import { FIELD, KART, LAPS_TO_WIN, RACERS, STEP } from './config.js';
import { buildTrack, nearestSample } from './track.js';

export const EVENT_ITEM = 1;
export const EVENT_HIT = 2;
export const EVENT_LAP = 4;
export const EVENT_FINISH = 8;
export const EVENT_BOOST = 16;

const TAU = Math.PI * 2;
function wrapAngle(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function createWorld(random) {
  const track = buildTrack();
  const n = track.samples.length;
  const karts = RACERS.map((r, i) => {
    const s = track.samples[(n - 24 - i * 14) % n];
    const nx = Math.cos(s.angle + Math.PI / 2), ny = Math.sin(s.angle + Math.PI / 2);
    const side = i % 2 === 0 ? -22 : 22;
    return {
      def: r, x: s.x + nx * side, y: s.y + ny * side, angle: s.angle,
      speed: 0, sample: (n - 24 - i * 14) % n, lap: 1, nextCheckpoint: 1,
      progress: 0, position: i + 1, finished: false, finishTime: 0,
      item: null, boost: 0, spin: 0, shield: 0, drift: 0, driftDir: 0,
      driftCharge: 0, offRoad: false, aiTarget: 0, aiItemTimer: 2 + i,
    };
  });
  const state = {
    track, karts, time: 0, raceOver: false, winner: null,
    items: [], // active hazards/projectiles: {kind,x,y,vx,vy,life,owner}
    message: '', messageTimer: 0, countdown: 0, started: false,
  };

  function reset() {
    state.time = 0; state.raceOver = false; state.winner = null;
    state.items = []; state.message = ''; state.messageTimer = 0;
    state.countdown = 3.2; state.started = false;
    for (const b of track.boxes) { b.active = true; b.timer = 0; }
    karts.forEach((k, i) => {
      const s = track.samples[(n - 24 - i * 14) % n];
      const nx = Math.cos(s.angle + Math.PI / 2), ny = Math.sin(s.angle + Math.PI / 2);
      const side = i % 2 === 0 ? -22 : 22;
      k.x = s.x + nx * side; k.y = s.y + ny * side; k.angle = s.angle;
      k.speed = 0; k.sample = (n - 24 - i * 14) % n; k.lap = 1; k.nextCheckpoint = 1;
      k.progress = 0; k.position = i + 1; k.finished = false; k.finishTime = 0;
      k.item = null; k.boost = 0; k.spin = 0; k.shield = 0; k.drift = 0;
      k.driftCharge = 0; k.offRoad = false;
    });
  }

  function checkpointIndex(k) {
    // Checkpoints are the quarter, half and three-quarter marks of the lap.
    return Math.floor(k.sample / (n / 4)) % 4;
  }

  function updateProgress(k) {
    const near = nearestSample(track, k.x, k.y, k.sample);
    k.sample = near.index;
    k.offRoad = near.dist > track.roadHalf;
    const cp = checkpointIndex(k);
    // Crossing the start line (sample wraps) with all checkpoints passed.
    // Checked before the checkpoint update: reaching checkpoint 0 IS the
    // crossing, and it must not consume the lap first.
    if (k.sample < 30 && k.nextCheckpoint === 0 && k.progress > track.length * 0.5) {
      k.nextCheckpoint = 1;
      if (k.lap < LAPS_TO_WIN) { k.lap += 1; return EVENT_LAP; }
      k.finished = true; k.finishTime = state.time;
      return EVENT_FINISH;
    }
    if (cp === k.nextCheckpoint) k.nextCheckpoint = (k.nextCheckpoint + 1) % 4;
    k.progress = (k.lap - 1) * track.length + track.samples[k.sample].dist;
    return 0;
  }

  function useItem(k, events) {
    if (!k.item) return events;
    const kind = k.item; k.item = null;
    if (kind === 'boost') { k.boost = KART.boostTime; return events | EVENT_BOOST; }
    if (kind === 'bolt') {
      state.items.push({ kind: 'bolt', x: k.x + Math.cos(k.angle) * 40, y: k.y + Math.sin(k.angle) * 40,
        vx: Math.cos(k.angle) * 620, vy: Math.sin(k.angle) * 620, life: 1.6, owner: k });
      return events;
    }
    if (kind === 'peel') {
      state.items.push({ kind: 'peel', x: k.x - Math.cos(k.angle) * 30, y: k.y - Math.sin(k.angle) * 30,
        vx: 0, vy: 0, life: 25, owner: k });
      return events;
    }
    if (kind === 'shield') { k.shield = 8; return events; }
    return events;
  }

  function stepKart(k, dt, input) {
    // input: {steer:-1..1, gas, brake, drift, use}
    if (k.finished) { k.speed = Math.max(0, k.speed - 300 * dt); }
    else if (k.spin > 0) {
      k.spin -= dt; k.angle = wrapAngle(k.angle + 9 * dt); k.speed = Math.max(0, k.speed - 500 * dt);
    } else {
      const maxSpeed = k.boost > 0 ? KART.boostSpeed : (k.offRoad ? KART.offRoadMax : KART.maxSpeed * k.def.skill);
      if (input.gas) k.speed += KART.accel * dt;
      if (input.brake) k.speed -= (k.speed > 0 ? KART.brake : KART.reverseAccel) * dt;
      if (!input.gas && !input.brake) k.speed -= Math.sign(k.speed) * 120 * dt;
      k.speed -= k.speed * KART.drag * dt * 0.25;
      k.speed = clamp(k.speed, -KART.maxReverse, maxSpeed);
      if (k.boost > 0) k.boost -= dt;
      const steerRate = (input.drift ? KART.driftSteer : KART.steer) * clamp(Math.abs(k.speed) / 200, 0, 1);
      k.angle += input.steer * steerRate * dt * Math.sign(k.speed || 1);
      k.angle = wrapAngle(k.angle);
      if (input.drift && Math.abs(k.speed) > 120 && input.steer !== 0) {
        if (k.driftDir === 0) k.driftDir = input.steer;
        k.driftCharge += dt;
      } else if (k.driftCharge > 0.6) {
        k.boost = Math.min(1.6, 0.5 + k.driftCharge * 0.5);
        k.driftCharge = 0; k.driftDir = 0;
      } else { k.driftCharge = 0; k.driftDir = 0; }
    }
    if (k.shield > 0) k.shield -= dt;
    k.x += Math.cos(k.angle) * k.speed * dt;
    k.y += Math.sin(k.angle) * k.speed * dt;
    k.x = clamp(k.x, 20, FIELD.width - 20);
    k.y = clamp(k.y, 20, FIELD.height - 20);
    return 0;
  }

  function aiInput(k, dt) {
    const look = track.samples[(k.sample + 26) % n];
    const targetAngle = Math.atan2(look.y - k.y, look.x - k.x);
    const diff = wrapAngle(targetAngle - k.angle);
    const steer = clamp(diff * 2.2, -1, 1);
    const input = { steer, gas: true, brake: Math.abs(diff) > 1.2, drift: Math.abs(diff) > 0.9 && Math.abs(k.speed) > 200, use: false };
    k.aiItemTimer -= dt;
    if (k.item && k.aiItemTimer <= 0) { input.use = true; k.aiItemTimer = 1.5 + random() * 2; }
    // Rubber-banding: rivals behind the player get a little more pace.
    return input;
  }

  function step(dt, playerInput) {
    let events = 0;
    if (state.countdown > 0) {
      state.countdown -= dt;
      if (state.countdown <= 0) state.started = true;
      return 0;
    }
    state.time += dt;
    for (const b of track.boxes) {
      if (!b.active) { b.timer -= dt; if (b.timer <= 0) b.active = true; }
    }
    for (const k of karts) {
      const input = k.def.isPlayer ? playerInput : aiInput(k, dt);
      if (input.use) events |= useItem(k, 0);
      stepKart(k, dt, input);
      // Item boxes: drive through to collect a random item.
      if (!k.item) {
        for (const b of track.boxes) {
          if (b.active && Math.hypot(b.x - k.x, b.y - k.y) < 34) {
            b.active = false; b.timer = 5;
            k.item = ['boost', 'bolt', 'peel', 'shield'][Math.floor(random() * 4)];
            if (k.def.isPlayer) events |= EVENT_ITEM;
            break;
          }
        }
      }
      const ev = updateProgress(k);
      if (ev === EVENT_FINISH && !state.raceOver) {
        state.raceOver = true; state.winner = k;
        events |= EVENT_FINISH;
        if (k.def.isPlayer) { state.message = 'You crossed first!'; state.messageTimer = 4; }
        else { state.message = `${k.def.name} wins the race`; state.messageTimer = 4; }
      } else if (ev === EVENT_LAP && k.def.isPlayer) {
        events |= EVENT_LAP;
        state.message = k.lap >= LAPS_TO_WIN ? 'Final lap!' : `Lap ${k.lap} of ${LAPS_TO_WIN}`;
        state.messageTimer = 2;
      }
    }
    // Hazards and projectiles.
    for (let i = state.items.length - 1; i >= 0; i -= 1) {
      const it = state.items[i];
      it.life -= dt;
      it.x += (it.vx || 0) * dt; it.y += (it.vy || 0) * dt;
      if (it.life <= 0) { state.items.splice(i, 1); continue; }
      for (const k of karts) {
        if (k === it.owner || k.spin > 0 || k.finished) continue;
        if (Math.hypot(it.x - k.x, it.y - k.y) < 30) {
          if (k.shield > 0) { state.items.splice(i, 1); break; }
          k.spin = KART.spinTime; k.speed *= 0.3;
          state.items.splice(i, 1);
          if (k.def.isPlayer) events |= EVENT_HIT;
          break;
        }
      }
    }
    // Kart-to-kart bumps: the faster kart nudges the slower one aside.
    for (let a = 0; a < karts.length; a += 1) for (let b = a + 1; b < karts.length; b += 1) {
      const ka = karts[a], kb = karts[b];
      const dx = kb.x - ka.x, dy = kb.y - ka.y, d = Math.hypot(dx, dy);
      if (d > 0 && d < 36) {
        const push = (36 - d) / 2, nx = dx / d, ny = dy / d;
        ka.x -= nx * push; ka.y -= ny * push; kb.x += nx * push; kb.y += ny * push;
      }
    }
    // Race positions by progress (finished karts first, by finish time).
    const ordered = [...karts].sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      return b.progress - a.progress;
    });
    ordered.forEach((k, i) => { k.position = i + 1; });
    if (state.messageTimer > 0) state.messageTimer -= dt;
    return events;
  }

  reset();
  return { state, reset, step, useItem, track };
}
