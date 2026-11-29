// Keyboard and mouse input for both fighters. Held keys give a move direction
// and block; one-shot presses (jump, each attack, start, pause) are queued as
// flags and taken once by the loop, so a press between two frames is never lost
// and never counted twice. Clicking an on-screen button fires that fighter's move.
import { MOVE_BURST, MOVE_JAB, MOVE_KICK, blankInput } from './world.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

// Player 1: A/D move, W jump, S block, F jab, G kick, H burst.
// Player 2: arrows move/jump/block, K jab, L kick, ; burst.
const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_JUMP = new Set(['KeyW']);
const P1_BLOCK = new Set(['KeyS']);
const P1_JAB = new Set(['KeyF']);
const P1_KICK = new Set(['KeyG']);
const P1_BURST = new Set(['KeyH']);
const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_JUMP = new Set(['ArrowUp']);
const P2_BLOCK = new Set(['ArrowDown']);
const P2_JAB = new Set(['KeyK']);
const P2_KICK = new Set(['KeyL']);
const P2_BURST = new Set(['Semicolon']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);

export function createInput(canvas) {
  const held = { p1Left: false, p1Right: false, p1Block: false, p2Left: false, p2Right: false, p2Block: false };
  const pressed = { p1Jump: false, p1Move: null, p2Jump: false, p2Move: null };
  let actions = 0;
  /** Buttons the renderer reports, as {player, move, x, y, w, h} in screen pixels. */
  const buttons = [];

  function note(code, down) {
    if (P1_LEFT.has(code)) held.p1Left = down;
    else if (P1_RIGHT.has(code)) held.p1Right = down;
    else if (P1_BLOCK.has(code)) held.p1Block = down;
    else if (P2_LEFT.has(code)) held.p2Left = down;
    else if (P2_RIGHT.has(code)) held.p2Right = down;
    else if (P2_BLOCK.has(code)) held.p2Block = down;
    else return false;
    return true;
  }

  window.addEventListener('keydown', (event) => {
    if (note(event.code, true)) { event.preventDefault(); return; }
    if (event.repeat) return;
    if (P1_JUMP.has(event.code)) pressed.p1Jump = true;
    else if (P1_JAB.has(event.code)) pressed.p1Move = MOVE_JAB;
    else if (P1_KICK.has(event.code)) pressed.p1Move = MOVE_KICK;
    else if (P1_BURST.has(event.code)) pressed.p1Move = MOVE_BURST;
    else if (P2_JUMP.has(event.code)) pressed.p2Jump = true;
    else if (P2_JAB.has(event.code)) pressed.p2Move = MOVE_JAB;
    else if (P2_KICK.has(event.code)) pressed.p2Move = MOVE_KICK;
    else if (P2_BURST.has(event.code)) pressed.p2Move = MOVE_BURST;
    else if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (RESTART.has(event.code)) actions |= ACTION_RESTART;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => { note(event.code, false); });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    for (const key of Object.keys(held)) held[key] = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    for (const b of buttons) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (b.player === 1) pressed.p1Move = b.move;
        else pressed.p2Move = b.move;
        return;
      }
    }
    actions |= ACTION_CONFIRM;
  });

  function take(player) {
    const input = blankInput();
    if (player === 1) {
      input.move = (held.p1Right ? 1 : 0) - (held.p1Left ? 1 : 0);
      input.jump = pressed.p1Jump;
      input.block = held.p1Block;
      input.movePressed = pressed.p1Move;
      pressed.p1Jump = false;
      pressed.p1Move = null;
    } else {
      input.move = (held.p2Right ? 1 : 0) - (held.p2Left ? 1 : 0);
      input.jump = pressed.p2Jump;
      input.block = held.p2Block;
      input.movePressed = pressed.p2Move;
      pressed.p2Jump = false;
      pressed.p2Move = null;
    }
    return input;
  }

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** This frame's control state for fighter 1 or 2. */
    takePlayer(player) { return take(player); },
    /** Replace the clickable buttons (called by the renderer each frame). */
    setButtons(list) {
      buttons.length = 0;
      for (const b of list) buttons.push(b);
    },
  };
}
