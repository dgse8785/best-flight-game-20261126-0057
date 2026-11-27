// Boot and the main loop for Sky Harbor Run: input is sampled every frame,
// the flight model advances in fixed 1/60 s steps, and the renderer paints
// the result. The game moves between title, play, paused and over screens.
//
// ?shot=start|ring|approach|end stages a deterministic scene instead of
// running the loop, paints it twice and sets window.__shotReady, which is
// how the entry's screenshots are taken.
import { STEP } from './config.js';
import { createWorld, EVENT_CRASHED, EVENT_LANDED, EVENT_RING, EVENT_RING_PERFECT } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const BEST_KEY = 'sky-harbor-run-best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private windows may refuse storage; the best then lasts this visit.
  }
}

if (shot) {
  const scene = stageShot(shot, world);
  let painted = 0;
  const paint = () => {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  runGame();
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.startEngine();
    announce('Airborne. Thread the rings and land at the harbour runway.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.stopEngine();
    const score = Math.floor(world.state.score);
    if (score > best) {
      best = score;
      saveBest(best);
    }
    announce(world.state.landed ? `Touchdown. Score ${score}.` : `Flight over. Score ${score}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let delta = (now - last) / 1000;
    last = now;
    if (delta > MAX_FRAME) delta = MAX_FRAME;

    if (screen === SCREEN_PLAY) {
      if (input.take(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
      } else {
        accumulator += delta;
        const axes = input.axes();
        while (accumulator >= STEP) {
          accumulator -= STEP;
          const events = world.step(STEP, axes);
          if (events & EVENT_RING) audio.ring(false);
          if (events & EVENT_RING_PERFECT) audio.ring(true);
          if (events & EVENT_LANDED) audio.touchdown();
          if (events & EVENT_CRASHED) audio.crash();
          if (world.state.over) {
            endGame();
            break;
          }
        }
        audio.engine(world.state.plane.throttle, world.state.plane.speed);
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.take(ACTION_PAUSE) || input.take(ACTION_CONFIRM)) screen = SCREEN_PLAY;
    } else if (input.take(ACTION_CONFIRM)) {
      startGame();
    }

    renderer.draw(world.state, screen, best);
  }
  requestAnimationFrame(frame);
}
