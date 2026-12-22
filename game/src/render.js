// Canvas renderer for Sunset Sprint Kart: the circuit, the karts, the items,
// the HUD (lap, position, speed, item slot, minimap) and the title, pause and
// finish screens. Everything is drawn from the world state, nothing is an image.
import { FIELD, ITEM_NAMES, LAPS_TO_WIN, PALETTE, FONT } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = FIELD.width, H = FIELD.height;

  function fit() {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function drawTrack(track) {
    // Grass with soft patches, a pond and trees for a sunset coast feel.
    ctx.fillStyle = PALETTE.grass; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 26; i += 1) {
      const x = ((i * 173) % 1240) + 20, y = ((i * 97) % 680) + 20;
      ctx.beginPath(); ctx.ellipse(x, y, 46, 26, i, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath(); ctx.ellipse(1050, 620, 90, 42, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath(); ctx.ellipse(1050, 620, 98, 48, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath(); ctx.ellipse(1050, 620, 86, 38, 0.4, 0, Math.PI * 2); ctx.fill();
    // Trees (deterministic spots, off the road).
    ctx.fillStyle = '#2c5e2a';
    const trees = [[80, 120], [1180, 120], [90, 620], [1210, 560], [640, 80], [640, 660], [300, 330], [980, 330]];
    for (const [x, y] of trees) {
      ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f7d3a'; ctx.beginPath(); ctx.arc(x - 5, y - 5, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c5e2a';
    }
    // Road: wide dark stroke, pale edges, dashed centre line.
    const s = track.samples;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.roadEdge; ctx.lineWidth = track.roadHalf * 2 + 10;
    ctx.beginPath(); s.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = PALETTE.road; ctx.lineWidth = track.roadHalf * 2;
    ctx.beginPath(); s.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = PALETTE.roadLine; ctx.lineWidth = 4; ctx.setLineDash([26, 30]);
    ctx.beginPath(); s.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    ctx.setLineDash([]);
    // Chequered start line across the road at sample 0.
    const a = s[0];
    ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.angle);
    for (let r = 0; r < 2; r += 1) for (let c = 0; c < 8; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(-8 + r * 8, -56 + c * 14, 8, 14);
    }
    ctx.restore();
  }

  function drawItems(state) {
    for (const b of state.track.boxes) {
      if (!b.active) continue;
      const pulse = 0.7 + 0.3 * Math.sin(state.time * 5 + b.x);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = `rgba(255,210,60,${pulse})`;
      ctx.fillRect(-13, -13, 26, 26);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect(-13, -13, 26, 26);
      ctx.restore();
      ctx.fillStyle = '#14161d'; ctx.font = 'bold 20px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', b.x, b.y + 1);
    }
    for (const it of state.items) {
      if (it.kind === 'peel') {
        ctx.fillStyle = '#ffd23c';
        ctx.beginPath(); ctx.ellipse(it.x, it.y, 12, 7, 0.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#a67c00'; ctx.beginPath(); ctx.ellipse(it.x, it.y, 6, 3, 0.6, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#ff8c1a';
        ctx.beginPath(); ctx.arc(it.x, it.y, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(it.x, it.y, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawKart(k) {
    ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.angle);
    if (k.shield > 0) {
      ctx.strokeStyle = 'rgba(56,182,255,0.8)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#14161d';
    ctx.fillRect(-20, -20, 12, 8); ctx.fillRect(-20, 12, 12, 8);
    ctx.fillRect(10, -20, 12, 8); ctx.fillRect(10, 12, 12, 8);
    ctx.fillStyle = k.def.dark; roundRect(ctx, -24, -15, 48, 30, 8); ctx.fill();
    ctx.fillStyle = k.def.color; roundRect(ctx, -22, -13, 44, 26, 7); ctx.fill();
    ctx.fillStyle = '#f5f1e8'; ctx.beginPath(); ctx.arc(2, 0, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = k.def.color; ctx.beginPath(); ctx.arc(2, 0, 5, 0, Math.PI * 2); ctx.fill();
    if (k.driftCharge > 0.6) {
      ctx.fillStyle = k.driftCharge > 1.2 ? '#ffd23c' : '#38b6ff';
      ctx.beginPath(); ctx.arc(-26, 10, 5, 0, Math.PI * 2); ctx.arc(-26, -10, 5, 0, Math.PI * 2); ctx.fill();
    }
    if (k.boost > 0) {
      ctx.fillStyle = 'rgba(255,140,26,0.85)';
      ctx.beginPath(); ctx.moveTo(-24, -8); ctx.lineTo(-44, 0); ctx.lineTo(-24, 8); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px ' + FONT; ctx.textAlign = 'center';
    ctx.fillText(k.def.name, k.x, k.y - 32);
  }

  function drawHud(state, screen) {
    const player = state.karts[0];
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    // Top-left: lap and position.
    ctx.fillStyle = 'rgba(20,22,29,0.85)'; roundRect(ctx, 16, 14, 210, 76, 10); ctx.fill();
    ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 30px ' + FONT;
    ctx.fillText(`${player.position}${['st', 'nd', 'rd', 'th'][player.position - 1] || 'th'}`, 30, 50);
    ctx.fillStyle = PALETTE.text; ctx.font = 'bold 18px ' + FONT;
    ctx.fillText(`LAP ${Math.min(player.lap, LAPS_TO_WIN)}/${LAPS_TO_WIN}`, 110, 48);
    ctx.fillStyle = PALETTE.muted; ctx.font = '15px ' + FONT;
    ctx.fillText(`Speed ${Math.round(Math.abs(player.speed) * 0.55)} km/h`, 30, 76);
    // Top-right: item slot.
    ctx.fillStyle = 'rgba(20,22,29,0.85)'; roundRect(ctx, W - 226, 14, 210, 76, 10); ctx.fill();
    ctx.fillStyle = PALETTE.muted; ctx.font = '13px ' + FONT;
    ctx.fillText('ITEM  [E]', W - 210, 36);
    ctx.fillStyle = player.item ? PALETTE.gold : PALETTE.muted; ctx.font = 'bold 17px ' + FONT;
    ctx.fillText(player.item ? ITEM_NAMES[player.item] : '— empty —', W - 210, 62);
    ctx.fillStyle = PALETTE.muted; ctx.font = '13px ' + FONT;
    ctx.fillText('Drift: hold Shift in a turn', W - 210, 80);
    // Minimap bottom-right.
    const mw = 190, mh = 108, ox = W - mw - 16, oy = H - mh - 16;
    ctx.fillStyle = 'rgba(20,22,29,0.85)'; roundRect(ctx, ox - 6, oy - 6, mw + 12, mh + 12, 10); ctx.fill();
    const sx = mw / W, sy = mh / H;
    ctx.strokeStyle = '#8b93a3'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.beginPath(); state.track.samples.forEach((p, i) => i === 0 ? ctx.moveTo(ox + p.x * sx, oy + p.y * sy) : ctx.lineTo(ox + p.x * sx, oy + p.y * sy)); ctx.closePath(); ctx.stroke();
    for (const k of state.karts) {
      ctx.fillStyle = k.def.color;
      ctx.beginPath(); ctx.arc(ox + k.x * sx, oy + k.y * sy, k.def.isPlayer ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
    }
    // Message banner.
    if (state.messageTimer > 0 && state.message) {
      ctx.fillStyle = 'rgba(20,22,29,0.85)';
      const w = ctx.measureText(state.message).width + 40;
      roundRect(ctx, (W - w) / 2, 110, w, 44, 10); ctx.fill();
      ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 22px ' + FONT; ctx.textAlign = 'center';
      ctx.fillText(state.message, W / 2, 140);
    }
    // Countdown.
    if (state.countdown > 0 && screen === SCREEN_PLAY) {
      const n = Math.ceil(state.countdown);
      ctx.fillStyle = n > 0 ? PALETTE.gold : '#7ee787'; ctx.font = 'bold 90px ' + FONT; ctx.textAlign = 'center';
      ctx.fillText(state.countdown > 0.2 ? String(n) : 'GO!', W / 2, H / 2 - 40);
    }
  }

  function panel(title, lines, hint) {
    ctx.fillStyle = 'rgba(20,22,29,0.82)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 54px ' + FONT;
    ctx.fillText(title, W / 2, 210);
    ctx.fillStyle = PALETTE.text; ctx.font = '22px ' + FONT;
    lines.forEach((line, i) => ctx.fillText(line, W / 2, 280 + i * 36));
    ctx.fillStyle = PALETTE.muted; ctx.font = '17px ' + FONT;
    ctx.fillText(hint, W / 2, 280 + lines.length * 36 + 30);
  }

  function draw(state, screen, best) {
    ctx.clearRect(0, 0, W, H);
    drawTrack(state.track);
    drawItems(state);
    for (const k of state.karts) drawKart(k);
    if (screen === SCREEN_TITLE) {
      panel('SUNSET SPRINT KART', [
        'Ember Coast Circuit  •  3 laps  •  4 karts on the grid',
        'Arrows / WASD to drive  •  Shift to drift  •  E to use an item',
        'Grab the glowing boxes: Turbo Pepper, Spark Bolt, Slip Peel, Ember Shield',
        'Drift through a turn to charge a boost — first across the line wins.',
      ], 'Press Space or click to start   •   Best finish: ' + (best || '—'));
    } else if (screen === SCREEN_PAUSED) {
      drawHud(state, screen);
      panel('PAUSED', ['Take a breath. The coast will wait.'], 'Press P or Space to keep racing');
    } else if (screen === SCREEN_OVER) {
      const player = state.karts[0];
      const place = player.finished ? player.position : '—';
      panel(player.position === 1 ? 'YOU WIN!' : 'RACE OVER', [
        `You finished ${place}${['st', 'nd', 'rd', 'th'][player.position - 1] || 'th'} of 4 in ${state.time.toFixed(1)}s`,
        `Winner: ${state.winner ? state.winner.def.name : '—'}  •  Best finish: ${best || '—'}`,
        'Items, drifts and one very sunny coast. Race again to beat it.',
      ], 'Press Space to race again');
    } else {
      drawHud(state, screen);
    }
  }

  return { draw, fit };
}
