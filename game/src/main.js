// Rooftop Rumble — main.js: boot and the fixed-step frame loop.
// `?seed=N` fixes the stage decorations; `?shot=start|play|ko|end&seed=N`
// stages a screenshot scene with the real simulation, then raises
// window.__shotReady for the capture harness.
import { STEP, VIEW_H, VIEW_W } from './config.js';
import { Keyboard } from './input.js';
import { SoundBank } from './audio.js';
import { Match } from './world.js';
import { render } from './render.js';
import { parseSeed } from './random.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = parseSeed(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const sounds = new SoundBank();
const keyboard = new Keyboard();
keyboard.attach();
const match = new Match(seed, sounds);

// Staged screenshot: run the real simulation into the scene, render it,
// then tell the harness the frame is ready.
if (shot) {
  stageShot(match, shot);
  render(ctx, match);
  requestAnimationFrame(() => {
    render(ctx, match);
    window.__shotReady = true;
  });
} else {
  // Live play: fixed 60 Hz steps, render every animation frame.
  let last = performance.now();
  let acc = 0;
  let frames = 0;
  const updateStatus = () => {
    const s = match.snapshot();
    statusEl.textContent = `${s.screen}, round ${s.round}, player 1 ${s.hp[0]} health, player 2 ${s.hp[1]} health, ${s.wins[0]} rounds to ${s.wins[1]}`;
  };
  const frame = (now) => {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += elapsed;
    if (keyboard.takeUi('KeyM')) {
      const muted = sounds.toggleMute();
      statusEl.textContent = muted ? 'Sound muted' : 'Sound on';
    }
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      const input = {
        p1: keyboard.playerInput('p1'),
        p2: keyboard.playerInput('p2'),
        ui: (code) => keyboard.takeUi(code),
        edge: (code) => keyboard.takePressed(code),
      };
      match.step(input);
      keyboard.consumeEdges();
      acc -= STEP;
      steps += 1;
    }
    if (steps === 5) acc = 0;
    render(ctx, match);
    frames += 1;
    if (frames % 30 === 0) updateStatus();
    requestAnimationFrame(frame);
  };
  updateStatus();
  requestAnimationFrame(frame);
}

// Play-test and harness hooks: a plain snapshot of the match, and the
// match itself for scripted checks. Nothing here touches the network.
window.__game = {
  snapshot: () => match.snapshot(),
  match,
};
