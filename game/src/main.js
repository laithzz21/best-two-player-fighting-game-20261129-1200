// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and match over, with round-end panels between rounds.
//
// ?seed=N fixes the bout. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { RECORD_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT_BLOCKED, EVENT_BURST, EVENT_HIT, EVENT_KO, EVENT_ROUND, createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const audio = createAudio();
let renderer;
let input;
if (!shot) input = createInput(canvas);
renderer = createRenderer(canvas, (buttons) => { if (input) input.setButtons(buttons); });

function readRecord() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECORD_KEY) ?? '{}');
    return { rook: parsed.rook | 0, vale: parsed.vale | 0 };
  } catch {
    return { rook: 0, vale: 0 };
  }
}

function saveRecord(value) {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(value));
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, createRandom(seed));
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.record);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let record = readRecord();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each knockout.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    audio.unlock();
    world.resetMatch();
    screen = SCREEN_PLAY;
    announce('Fight! Rook versus Vale. Best of three rounds.');
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) audio.jab();
    if (events & EVENT_BLOCKED) audio.block();
    if (events & EVENT_BURST) audio.burst();
    if (events & EVENT_KO) {
      audio.ko();
      const winner = world.state.matchWinner || world.state.winner;
      announce(winner ? `Knockout! ${winner.name} wins the round.` : 'Time! The round is a draw.');
    } else if (events & EVENT_ROUND) {
      audio.round();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startMatch();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startMatch();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    // The match is over once a fighter has taken two rounds.
    if (world.state.phase === 'matchEnd' && screen === SCREEN_PLAY) {
      screen = SCREEN_OVER;
      const winner = world.state.matchWinner;
      if (winner) {
        if (winner === world.rook) record.rook += 1;
        else record.vale += 1;
        saveRecord(record);
      }
      announce(winner ? `${winner.name} takes the match!` : 'The match is a draw.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const events = world.step(STEP, input.takePlayer(1), input.takePlayer(2));
        handleEvents(events);
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, record);
  }

  // Leaving the tab pauses a running bout rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Two players, one arena. Press Space or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
