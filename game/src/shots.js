// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh match for a fixed number of steps, steered by a
// simple autopilot (walk toward the foe, strike when in range, block sometimes),
// so the frame is what a short bout really looks like and the same seed always
// gives the same frame.
import { STEP, ROUND } from './config.js';
import { blankInput, MOVE_BURST, MOVE_JAB, MOVE_KICK } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 9;
const END_LIMIT_SECONDS = 120;
const SAMPLE = 1 / 30;

/** A simple fighting autopilot: close the gap, strike in range, block now and then. */
function autopilot(self, foe, random, passive) {
  const input = blankInput();
  const gap = foe.x - self.x;
  const distance = Math.abs(gap);
  const direction = gap > 0 ? 1 : -1;
  if (self.state === 'ko' || self.stun > 0) return input;
  if (passive) {
    // The end scene's loser: walks in, never blocks, rarely strikes.
    if (distance > 90) input.move = direction;
    else if (random() < 0.2) input.movePressed = MOVE_JAB;
    return input;
  }
  if (distance > 110) {
    input.move = direction;
    if (random() < 0.02) input.jump = true;
  } else if (distance > 70) {
    const roll = random();
    if (roll < 0.45) input.movePressed = MOVE_KICK;
    else if (roll < 0.6) input.movePressed = MOVE_JAB;
    else if (roll < 0.68) input.block = true;
    else input.move = direction;
  } else {
    const roll = random();
    if (self.meter >= 50 && roll < 0.25) input.movePressed = MOVE_BURST;
    else if (roll < 0.55) input.movePressed = MOVE_JAB;
    else if (roll < 0.8) input.movePressed = MOVE_KICK;
    else input.block = true;
  }
  return input;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the match record to show.
 */
export function stageShot(name, world, random) {
  world.resetMatch();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, blankInput(), blankInput());
    }
    // The title is a backdrop, not a bout in progress: show a full round clock.
    world.state.timer = ROUND.seconds;
    return { screen: SCREEN_TITLE, record: { rook: 0, vale: 0 } };
  }
  if (name === 'play') {
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      const a = autopilot(world.rook, world.vale, random, false);
      const b = autopilot(world.vale, world.rook, random, false);
      world.step(STEP, a, b);
      if (world.state.phase !== 'fight') break;
    }
    return { screen: SCREEN_PLAY, record: { rook: 0, vale: 0 } };
  }
  // End: Rook fights hard, Vale stays passive, until a knockout lands.
  let guard = 0;
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    const a = autopilot(world.rook, world.vale, random, false);
    const b = autopilot(world.vale, world.rook, random, true);
    world.step(STEP, a, b);
    guard += 1;
    if (world.state.phase !== 'fight') break;
    // Nudge the bout along if both fighters stall out of range.
    if (guard % Math.round(3 / SAMPLE) === 0 && Math.abs(world.rook.x - world.vale.x) > 200) {
      world.rook.x += world.rook.x < world.vale.x ? 60 : -60;
    }
  }
  const over = world.state.phase === 'matchEnd' || world.state.phase === 'roundEnd';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, record: { rook: world.rook.wins, vale: world.vale.wins } };
}
