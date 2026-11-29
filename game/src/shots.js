// Rooftop Rumble — shots.js: staged screenshot scenes. Each scene is the
// real game in a genuine state: the fight steps forward with the same
// stepWorld the player runs, driven by scripted keys instead of a keyboard.
// `?shot=<name>&seed=N`.
//
//   start — title screen over the two fighters posing on the rooftop
//   play  — mid-fight: a punch and a kick have just landed, sparks flying
//   ko    — the K.O. moment: one fighter down, the banner up, slow motion
//   end   — match over: the winner celebrates under falling confetti

import { STEP } from './config.js';

function blankInput() {
  return {
    p1: { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false },
    p2: { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false },
    ui: () => false,
    edge: () => false,
  };
}

function cloneInput(base) {
  return {
    p1: { ...base.p1 },
    p2: { ...base.p2 },
    ui: base.ui,
    edge: base.edge,
  };
}

// Step the match forward `seconds` of game time with a fixed input.
function runFor(match, seconds, input) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) match.step(cloneInput(input));
}

// Step until the match reaches a screen (or a step budget runs out).
function runUntilScreen(match, screen, maxSeconds, input) {
  const steps = Math.round(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    match.step(cloneInput(input));
    if (match.screen === screen) return true;
  }
  return false;
}

function startScene(match) {
  // Title screen as the game opens it: fighters idle at the roof's edges,
  // clear of the title text, posing for the cover.
  match.fighters[0].reset(170, 1);
  match.fighters[1].reset(1110, -1);
  match.screen = 'title';
  match.phaseT = 0;
  match.time = 0.5; // a fixed moment, so the title blink is deterministic
}

function playScene(match) {
  match.selections = [0, 1]; // Ember vs Boulder
  match.startMatch();
  const idle = blankInput();
  runUntilScreen(match, 'fight', 3, idle);
  // Walk toward each other.
  const approach = blankInput();
  approach.p1.right = true;
  approach.p2.left = true;
  runFor(match, 0.85, approach);
  // Trade blows: P1 punches, P2 kicks, P1 kicks — real hits, real sparks.
  // Each wait outlasts the previous hitstun, or the next attack's edge
  // would be swallowed by the stun and the swing would never start.
  const trade = blankInput();
  trade.p1.punch = true;
  match.step(cloneInput(trade));
  runFor(match, 0.5, blankInput());
  const trade2 = blankInput();
  trade2.p2.kick = true;
  match.step(cloneInput(trade2));
  runFor(match, 0.65, blankInput());
  // The kick's knockback shoved P1 out of range: walk back in first.
  const reapproach = blankInput();
  reapproach.p1.right = true;
  runFor(match, 0.3, reapproach);
  const hpBefore = match.fighters[1].hp;
  const trade3 = blankInput();
  trade3.p1.kick = true;
  match.step(cloneInput(trade3));
  // Step until the kick actually lands (health drops below what the punch
  // left), then a few frames more: the kick is mid-swing and the sparks
  // are still in the air.
  for (let i = 0; i < Math.round(1 / STEP); i += 1) {
    if (match.fighters[1].hp < hpBefore) break;
    match.step(cloneInput(blankInput()));
  }
  runFor(match, 0.07, blankInput());
}

function koScene(match) {
  match.selections = [0, 2]; // Ember vs Volt
  match.startMatch();
  const idle = blankInput();
  runUntilScreen(match, 'fight', 3, idle);
  // Put Volt one kick from defeat and Ember in range, then land the kick
  // through the real hit path: damage, slow-mo, K.O. banner.
  const [ember, volt] = match.fighters;
  ember.x = 560;
  volt.x = 650;
  ember.facing = 1;
  volt.facing = -1;
  volt.hp = 6;
  const kick = blankInput();
  kick.p1.kick = true;
  match.step(cloneInput(kick));
  // Step until the K.O. banner is up, then a beat into the slow motion so
  // the loser is flat on the roof with the dizzy stars circling.
  for (let i = 0; i < Math.round(2 / STEP); i += 1) {
    match.step(cloneInput(blankInput()));
    if (match.banner && match.banner.text === 'K.O.!') break;
  }
  runFor(match, 1.25, blankInput());
}

function endScene(match) {
  // A match just won: Ember takes round 2 and the match, 2–0.
  match.selections = [0, 1];
  match.startMatch();
  match.round = 2;
  match.wins = [2, 0];
  match.fighters[0].hp = 100;
  match.fighters[1].hp = 0;
  match.fighters[0].x = 520;
  match.fighters[0].facing = 1;
  match.fighters[1].x = 720;
  match.fighters[1].facing = -1;
  match.fighters[1].state = 'ko';
  match.fighters[1].koPose = 1;
  match.endMatch(0);
  // Let the confetti fall into frame.
  runFor(match, 0.9, blankInput());
  match.time = 0.4; // a fixed moment, so the rematch prompt is showing
}

export function stageShot(match, name) {
  if (name === 'start') { startScene(match); return; }
  if (name === 'play') { playScene(match); return; }
  if (name === 'ko') { koScene(match); return; }
  if (name === 'end') { endScene(match); return; }
  startScene(match);
}
