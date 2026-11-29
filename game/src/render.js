// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 arena is scaled to fit the window and centred, the margin filled with
// the backdrop colour. Fighters are drawn from canvas shapes — a head, torso,
// limbs and a weapon glow — in poses that change with their state, so a jab
// reaches out, a kick extends a leg, a block raises both arms, and a KO fighter
// lies flat. Flat colours and canvas text for the HUD and the panels.
import { FIELD, FONT, PALETTE, ROUND } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 660, top: 120, line: 36, bottom: 76 };

function cachedLabel(prefix) {
  let value = '';
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas, onButtons) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };
  const timerLabel = cachedLabel('');
  const roundLabel = cachedLabel('ROUND ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.ratio = ratio;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  /** Convert arena coordinates to screen pixels for the clickable buttons. */
  function toScreen(x, y) {
    return { x: view.x + x * view.scale, y: view.y + y * view.scale };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function bar(x, y, w, h, frac, fill, back, flip) {
    context.fillStyle = back;
    context.fillRect(x, y, w, h);
    const fw = Math.max(0, Math.min(1, frac)) * w;
    context.fillStyle = fill;
    if (flip) context.fillRect(x + w - fw, y, fw, h);
    else context.fillRect(x, y, fw, h);
    context.strokeStyle = 'rgba(0,0,0,0.55)';
    context.lineWidth = 2;
    context.strokeRect(x, y, w, h);
  }

  function torch(x, y, t) {
    const flicker = 0.8 + 0.2 * Math.sin(t * 7 + x);
    context.fillStyle = '#3a2a1e';
    context.fillRect(x - 4, y, 8, 34);
    const glow = context.createRadialGradient(x, y - 8, 2, x, y - 8, 42 * flicker);
    glow.addColorStop(0, 'rgba(255,170,60,0.85)');
    glow.addColorStop(1, 'rgba(255,90,42,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(x, y - 8, 42 * flicker, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.torch;
    context.beginPath();
    context.ellipse(x, y - 12, 7 * flicker, 12 * flicker, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawArena(state, t) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Distant pillars and a moon.
    context.fillStyle = 'rgba(255,220,160,0.9)';
    context.beginPath();
    context.arc(1060, 110, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1d1420';
    for (const px of [90, 300, 980, 1180]) {
      context.fillRect(px, 180, 46, FIELD.groundY - 180);
      context.fillRect(px - 8, 168, 62, 18);
    }
    // Drifting embers.
    for (const ember of state.embers) {
      context.fillStyle = 'rgba(255,140,50,0.75)';
      context.fillRect(ember.x, ember.y, ember.size, ember.size);
    }
    // Ground and torches.
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundLine;
    context.fillRect(0, FIELD.groundY, FIELD.width, 4);
    torch(70, FIELD.groundY - 34, t);
    torch(1210, FIELD.groundY - 34, t);
    context.strokeStyle = 'rgba(255,200,120,0.16)';
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(640, FIELD.groundY + 44, 420, 26, 0, 0, Math.PI * 2);
    context.stroke();
  }

  /** One fighter, posed by state. Attack poses stretch the striking limb by the move's reach. */
  function drawFighter(f, t) {
    const ctx = context;
    const cx = f.x + 32;
    const feet = f.y + 148;
    const bob = f.state === 'walk' ? Math.sin(t * 12 + f.x) * 2 : Math.sin(t * 2.4) * 1.5;
    const top = f.y + bob * (f.state === 'idle' ? 1 : 0);
    if (f.state === 'ko') {
      // Lying flat, knocked down.
      ctx.fillStyle = f.dark;
      ctx.fillRect(f.x - 10, FIELD.groundY - 26, 150, 26);
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x + (f.facing === 1 ? 148 : 2), FIELD.groundY - 30, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(f.x + (f.facing === 1 ? 142 : 8), FIELD.groundY - 36, 3, 0, Math.PI * 2);
      ctx.arc(f.x + (f.facing === 1 ? 154 : -4), FIELD.groundY - 36, 3, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const flash = f.flash > 0 && Math.floor(t * 20) % 2 === 0;
    const body = flash ? '#ffffff' : f.color;
    const dark = flash ? '#ffd9d9' : f.dark;
    const dir = f.facing;
    // Legs.
    ctx.fillStyle = dark;
    const step = f.state === 'walk' ? Math.sin(t * 12) * 10 : 0;
    ctx.fillRect(cx - 16 + step, top + 96, 12, 52);
    ctx.fillRect(cx + 4 - step, top + 96, 12, 52);
    // Torso, leaning into attacks and blocks.
    const lean = f.state === 'attack' ? 10 * dir : f.state === 'block' ? -6 * dir : 0;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(cx - 22 + lean, top + 100);
    ctx.lineTo(cx + 22 + lean, top + 100);
    ctx.lineTo(cx + 18 + lean, top + 42);
    ctx.lineTo(cx - 18 + lean, top + 42);
    ctx.closePath();
    ctx.fill();
    // Belt and chest mark.
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 22 + lean, top + 88, 44, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(cx + lean, top + 64, 7, 0, Math.PI * 2);
    ctx.fill();
    // Head with a headband trailing behind.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx + lean, top + 24, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.meter;
    ctx.fillRect(cx - 19 + lean, top + 12, 38, 6);
    const wave = Math.sin(t * 6) * 4;
    ctx.strokeStyle = PALETTE.meter;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 18 + lean - dir * 0, top + 15);
    ctx.quadraticCurveTo(cx - dir * 34, top + 10 + wave, cx - dir * 48, top + 20 + wave);
    ctx.stroke();
    // Eyes face the foe.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx + lean + dir * 7, top + 22, 4, 0, Math.PI * 2);
    ctx.fill();
    // Arms: guard, block, or the striking limb for the current move.
    ctx.strokeStyle = body;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    if (f.state === 'block') {
      ctx.beginPath();
      ctx.moveTo(cx + lean, top + 52);
      ctx.lineTo(cx + lean + dir * 26, top + 46);
      ctx.moveTo(cx + lean, top + 66);
      ctx.lineTo(cx + lean + dir * 24, top + 60);
      ctx.stroke();
    } else if (f.state === 'attack' && f.attack) {
      const reach = { jab: 58, kick: 92, burst: 120 }[f.attack] || 58;
      if (f.attack === 'kick') {
        ctx.beginPath();
        ctx.moveTo(cx + lean, top + 96);
        ctx.lineTo(cx + lean + dir * reach, top + 78);
        ctx.stroke();
        ctx.fillStyle = dark;
        ctx.fillRect(cx + lean + dir * reach - 8, top + 70, 20, 14);
        ctx.beginPath();
        ctx.moveTo(cx + lean, top + 52);
        ctx.lineTo(cx + lean + dir * 20, top + 66);
        ctx.stroke();
      } else {
        const glow = f.attack === 'burst';
        if (glow) {
          const g = ctx.createRadialGradient(cx + lean + dir * reach, top + 56, 4, cx + lean + dir * reach, top + 56, 30);
          g.addColorStop(0, 'rgba(255,150,50,0.95)');
          g.addColorStop(1, 'rgba(255,90,42,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx + lean + dir * reach, top + 56, 30, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.moveTo(cx + lean, top + 52);
        ctx.lineTo(cx + lean + dir * reach, top + 56);
        ctx.moveTo(cx + lean, top + 66);
        ctx.lineTo(cx + lean + dir * 18, top + 80);
        ctx.stroke();
        ctx.fillStyle = glow ? PALETTE.ember : body;
        ctx.beginPath();
        ctx.arc(cx + lean + dir * reach, top + 56, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Guard stance.
      ctx.beginPath();
      ctx.moveTo(cx + lean, top + 52);
      ctx.lineTo(cx + lean + dir * 24, top + 62);
      ctx.moveTo(cx + lean, top + 66);
      ctx.lineTo(cx + lean + dir * 20, top + 76);
      ctx.stroke();
    }
    // Name tag.
    text(f.name, cx, top - 12, 15, PALETTE.muted, 'center', '700');
    void feet;
  }

  function drawHud(state) {
    const { rook, vale } = state;
    // Health bars.
    bar(40, 28, 480, 26, rook.health / 100, rook.health > 30 ? PALETTE.healthFull : PALETTE.healthLow, '#3a2027', false);
    bar(760, 28, 480, 26, vale.health / 100, vale.health > 30 ? PALETTE.healthFull : PALETTE.healthLow, '#3a2027', true);
    text('ROOK', 40, 94, 20, rook.color, 'left', '800');
    text('VALE', 1240, 94, 20, vale.color, 'right', '800');
    // Meter bars.
    bar(40, 60, 300, 10, rook.meter / 100, PALETTE.meter, '#3a2f1e', false);
    bar(940, 60, 300, 10, vale.meter / 100, PALETTE.meter, '#3a2f1e', true);
    text('METER', 348, 70, 12, PALETTE.muted, 'left', '700');
    text('METER', 932, 70, 12, PALETTE.muted, 'right', '700');
    // Timer and round pips.
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.arc(640, 46, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.meter;
    context.lineWidth = 3;
    context.stroke();
    text(timerLabel(String(Math.ceil(state.timer))), 640, 58, 28, PALETTE.text, 'center', '800');
    text(roundLabel(String(state.round)), 640, 108, 16, PALETTE.muted, 'center', '700');
    for (let i = 0; i < ROUND.winsToTake; i += 1) {
      context.fillStyle = i < rook.wins ? PALETTE.ko : '#4a3540';
      context.beginPath();
      context.arc(560 - i * 26, 46, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = i < vale.wins ? PALETTE.ko : '#4a3540';
      context.beginPath();
      context.arc(720 + i * 26, 46, 9, 0, Math.PI * 2);
      context.fill();
    }
    // On-screen buttons, clickable with the mouse.
    const buttons = [];
    const labels = [['JAB', 'jab'], ['KICK', 'kick'], ['BURST', 'burst']];
    labels.forEach(([label, move], i) => {
      for (const side of [0, 1]) {
        const bx = side === 0 ? 60 + i * 120 : 940 + i * 120;
        const by = FIELD.height - 52;
        context.fillStyle = side === 0 ? 'rgba(232,68,46,0.85)' : 'rgba(46,196,182,0.85)';
        context.fillRect(bx, by, 104, 36);
        context.fillStyle = '#fff';
        context.font = `700 15px ${FONT}`;
        context.textAlign = 'center';
        context.fillText(label, bx + 52, by + 24);
        const s = toScreen(bx, by);
        buttons.push({ player: side + 1, move, x: s.x, y: s.y, w: 104 * view.scale, h: 36 * view.scale });
      }
    });
    if (onButtons) onButtons(buttons);
    text('P1: A/D move · W jump · S block · F jab · G kick · H burst', 60, FIELD.height - 66, 14, PALETTE.muted, 'left');
    text('P2: ←/→ move · ↑ jump · ↓ block · K jab · L kick · ; burst', 1220, FIELD.height - 66, 14, PALETTE.muted, 'right');
  }

  function drawPanel(lines, prompt) {
    const height = PANEL.top + PANEL.line * lines.length + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    context.fillStyle = 'rgba(16,10,16,0.88)';
    context.fillRect(x, PANEL.top, PANEL.width, height - PANEL.top);
    context.strokeStyle = PALETTE.meter;
    context.lineWidth = 3;
    context.strokeRect(x, PANEL.top, PANEL.width, height - PANEL.top);
    lines.forEach((line, i) => {
      text(line.text, FIELD.width / 2, PANEL.top + 62 + i * PANEL.line, line.size, line.color, 'center', line.weight || '700');
    });
    if (prompt) text(prompt, FIELD.width / 2, height - 26, 17, PALETTE.muted, 'center');
  }

  function draw(state, screen, record) {
    const t = state.elapsed;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawArena(state, t);
    drawFighter(state.rook, t);
    drawFighter(state.vale, t);
    drawHud(state);
    context.setTransform(1, 0, 0, 1, 0, 0);

    if (screen === SCREEN_TITLE) {
      context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
      drawPanel([
        { text: 'EMBER CLASH', size: 64, color: PALETTE.ko, weight: '900' },
        { text: 'A two-player arena duel — best of three rounds', size: 22, color: PALETTE.text },
        { text: 'Rook vs Vale · jabs, kicks and the Ember Burst', size: 20, color: PALETTE.muted },
        { text: `Matches won — Rook ${record.rook} · Vale ${record.vale}`, size: 18, color: PALETTE.muted },
      ], 'Press Space or click to fight');
      context.setTransform(1, 0, 0, 1, 0, 0);
    } else if (screen === SCREEN_PAUSED) {
      context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
      drawPanel([
        { text: 'PAUSED', size: 48, color: PALETTE.text, weight: '900' },
        { text: 'Take a breath, fighters.', size: 20, color: PALETTE.muted },
      ], 'Press P or Space to resume · R restarts the match');
      context.setTransform(1, 0, 0, 1, 0, 0);
    } else if (state.phase === 'roundEnd' || state.phase === 'matchEnd') {
      context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
      const isMatch = state.phase === 'matchEnd';
      const title = isMatch
        ? `${state.matchWinner ? state.matchWinner.name.toUpperCase() : 'DRAW'} TAKES THE MATCH`
        : (state.winner ? `${state.winner.name.toUpperCase()} WINS ROUND ${state.round}` : `ROUND ${state.round} — DRAW`);
      const sub = isMatch
        ? `Final score — Rook ${state.rook.wins} · Vale ${state.vale.wins}`
        : (state.winner ? `${state.winner.name} leads ${state.winner.wins} – ${state.winner === state.rook ? state.vale.wins : state.rook.wins}` : 'Even on health — no one takes the round');
      drawPanel([
        { text: state.winner || state.matchWinner ? 'K.O.!' : 'TIME!', size: 44, color: PALETTE.ko, weight: '900' },
        { text: title, size: 30, color: PALETTE.text, weight: '800' },
        { text: sub, size: 20, color: PALETTE.muted },
      ], isMatch ? 'Press Space or R for a new match' : 'Next round begins shortly…');
      context.setTransform(1, 0, 0, 1, 0, 0);
    }
  }

  return { draw, resize };
}
