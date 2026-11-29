// The fight's rules and state, with no drawing and no browser in it: two
// fighters, their health and meter, the three moves with their ranges, blocking,
// jumping, hit stun, the round timer and the best-of-three match. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react
// (sounds, announcements) without the world knowing about screens or audio.
// Nothing here allocates after createWorld returns.
import { FIELD, FIGHTER, MOVES, ROUND, STEP } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_BURST = 4;
export const EVENT_KO = 8;
export const EVENT_ROUND = 16;

export const MOVE_JAB = 'jab';
export const MOVE_KICK = 'kick';
export const MOVE_BURST = 'burst';

/** A fighter's per-frame input: move -1/0/1, jump and block held, one move pressed. */
export function blankInput() {
  return { move: 0, jump: false, block: false, movePressed: null };
}

function makeFighter(name, color, dark, x, facing) {
  return {
    name, color, dark, x, facing,
    y: FIELD.groundY - FIGHTER.height,
    vx: 0, vy: 0, onGround: true,
    health: FIGHTER.maxHealth, meter: 0,
    state: 'idle', // idle | walk | jump | block | attack | hit | ko
    attack: null, attackT: 0, attackHit: false,
    stun: 0, wins: 0, flash: 0,
  };
}

/** Horizontal gap between the fighters' facing edges; negative when overlapping. */
function gap(a, b) {
  if (a.facing === 1) return b.x - (a.x + FIGHTER.width);
  return a.x - (b.x + FIGHTER.width);
}

export function createWorld(random) {
  const rook = makeFighter('Rook', '#e8442e', '#8f1f14', 300, 1);
  const vale = makeFighter('Vale', '#2ec4b6', '#14685f', 916, -1);
  const state = {
    rook, vale,
    timer: ROUND.seconds,
    round: 1,
    phase: 'fight', // fight | roundEnd | matchEnd
    phaseT: 0,
    winner: null,
    matchWinner: null,
    elapsed: 0,
    embers: [],
    shake: 0,
  };
  for (let i = 0; i < 40; i += 1) {
    state.embers.push({ x: 0, y: 0, speed: 0, size: 0, drift: 0 });
  }

  function resetRound() {
    for (const f of [rook, vale]) {
      f.health = FIGHTER.maxHealth;
      f.meter = 0;
      f.state = 'idle';
      f.attack = null;
      f.stun = 0;
      f.vx = 0;
      f.vy = 0;
      f.onGround = true;
      f.y = FIELD.groundY - FIGHTER.height;
    }
    rook.x = 300; rook.facing = 1;
    vale.x = 916; vale.facing = -1;
    state.timer = ROUND.seconds;
    state.phase = 'fight';
    state.phaseT = 0;
    state.winner = null;
  }

  function resetMatch() {
    rook.wins = 0;
    vale.wins = 0;
    state.round = 1;
    state.matchWinner = null;
    resetRound();
  }

  function startAttack(f, kind) {
    const move = MOVES[kind];
    if (kind === MOVE_BURST && f.meter < FIGHTER.specialCost) return false;
    if (kind === MOVE_BURST) f.meter -= FIGHTER.specialCost;
    f.attack = kind;
    f.attackT = 0;
    f.attackHit = false;
    f.state = 'attack';
    f.vx = f.facing * move.lunge;
    return true;
  }

  /** Apply one landed hit: blocking halves it, meter grows for both fighters. */
  function landHit(attacker, defender, move, events) {
    const blocked = defender.state === 'block' && defender.onGround;
    const damage = blocked ? Math.max(1, Math.round(move.damage * FIGHTER.blockFactor)) : move.damage;
    defender.health = Math.max(0, defender.health - damage);
    defender.stun = blocked ? FIGHTER.blockStun : FIGHTER.hitStun;
    defender.state = blocked ? 'block' : 'hit';
    defender.flash = 0.18;
    defender.vx = attacker.facing * (blocked ? 120 : 260);
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + FIGHTER.meterPerHit);
    defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + FIGHTER.meterPerTaken);
    state.shake = blocked ? 4 : 8;
    return events | (blocked ? EVENT_BLOCKED : EVENT_HIT);
  }

  function stepFighter(f, foe, input, dt) {
    if (f.stun > 0) f.stun = Math.max(0, f.stun - dt);
    if (f.flash > 0) f.flash = Math.max(0, f.flash - dt);
    if (f.state === 'ko') return 0;
    let events = 0;

    // Face the foe whenever free to act.
    if (f.state !== 'attack') f.facing = foe.x + FIGHTER.width / 2 > f.x + FIGHTER.width / 2 ? 1 : -1;

    if (f.state === 'attack') {
      f.attackT += dt;
      const move = MOVES[f.attack];
      const total = move.startup + move.active + move.recover;
      if (!f.attackHit && f.attackT >= move.startup && f.attackT <= move.startup + move.active) {
        const reach = gap(f, foe) <= move.reach && gap(f, foe) > -FIGHTER.width;
        const vertical = foe.y + FIGHTER.height > f.y + 20;
        if (reach && vertical && foe.state !== 'ko') {
          f.attackHit = true;
          events |= landHit(f, foe, move, 0);
          if (f.attack === MOVE_BURST) events |= EVENT_BURST;
        }
      }
      if (f.attackT >= total) {
        f.attack = null;
        f.state = 'idle';
      }
      f.vx *= 0.82;
    } else if (f.stun > 0) {
      f.state = 'hit';
      f.vx *= 0.86;
    } else {
      if (input.movePressed && f.onGround) {
        if (startAttack(f, input.movePressed)) {
          if (input.movePressed === MOVE_BURST) events |= EVENT_BURST;
        }
      } else if (input.block && f.onGround) {
        f.state = 'block';
        f.vx = 0;
      } else {
        f.vx = input.move * FIGHTER.walkSpeed;
        f.state = f.onGround ? (input.move !== 0 ? 'walk' : 'idle') : 'jump';
        if (input.jump && f.onGround) {
          f.vy = -FIGHTER.jumpSpeed;
          f.onGround = false;
          f.state = 'jump';
        }
      }
    }

    // Gravity and the floor.
    if (!f.onGround || f.vy !== 0) {
      f.vy += FIGHTER.gravity * dt;
      f.y += f.vy * dt;
      if (f.y >= FIELD.groundY - FIGHTER.height) {
        f.y = FIELD.groundY - FIGHTER.height;
        f.vy = 0;
        f.onGround = true;
        if (f.state === 'jump') f.state = 'idle';
      }
    }

    f.x += f.vx * dt;
    // Keep the fighters inside the arena and out of each other's bodies.
    f.x = Math.min(FIELD.width - FIGHTER.width - 24, Math.max(24, f.x));
    const overlap = FIGHTER.width - Math.abs(foe.x - f.x);
    if (overlap > 0 && Math.abs(foe.y - f.y) < FIGHTER.height * 0.8) {
      f.x += (f.x < foe.x ? -1 : 1) * (overlap / 2 + 0.5);
      f.x = Math.min(FIELD.width - FIGHTER.width - 24, Math.max(24, f.x));
    }
    return events;
  }

  function endRound(winner, events) {
    state.phase = 'roundEnd';
    state.phaseT = 0;
    state.winner = winner;
    if (winner) {
      winner.wins += 1;
      if (winner.wins >= ROUND.winsToTake) {
        state.phase = 'matchEnd';
        state.matchWinner = winner;
      }
    }
    return events | EVENT_ROUND;
  }

  /** One fixed step. Inputs are the two fighters' controls for this step. */
  function step(dt, inputA, inputB) {
    let events = 0;
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    // Drifting arena embers, purely decorative, seeded so screenshots repeat.
    for (const ember of state.embers) {
      ember.y -= ember.speed * dt;
      ember.x += ember.drift * dt;
      if (ember.y < -10) {
        ember.y = FIELD.groundY + 10;
        ember.x = random() * FIELD.width;
        ember.speed = 14 + random() * 30;
        ember.size = 2 + random() * 3;
        ember.drift = (random() - 0.5) * 12;
      }
    }

    if (state.phase === 'fight') {
      state.timer = Math.max(0, state.timer - dt);
      events |= stepFighter(rook, vale, inputA, dt);
      events |= stepFighter(vale, rook, inputB, dt);
      if (rook.health <= 0 || vale.health <= 0) {
        const loser = rook.health <= 0 ? rook : vale;
        const winner = loser === rook ? vale : rook;
        loser.state = 'ko';
        loser.vx = 0;
        state.shake = 14;
        events |= EVENT_KO;
        events = endRound(winner, events);
      } else if (state.timer <= 0) {
        const winner = rook.health === vale.health ? null : (rook.health > vale.health ? rook : vale);
        events = endRound(winner, events);
      }
    } else {
      state.phaseT += dt;
      if (state.phase === 'roundEnd' && state.phaseT > 2.2) {
        state.round += 1;
        resetRound();
      }
    }
    return events;
  }

  // Seed the embers once so the first painted frame already has them.
  for (const ember of state.embers) {
    ember.y = random() * FIELD.groundY;
    ember.x = random() * FIELD.width;
    ember.speed = 14 + random() * 30;
    ember.size = 2 + random() * 3;
    ember.drift = (random() - 0.5) * 12;
  }

  resetMatch();
  return { state, rook, vale, resetMatch, resetRound, step };
}
