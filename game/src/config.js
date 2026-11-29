// Rooftop Rumble — config.js: every tuning number for the fight.
// Two humans share one keyboard on a neon rooftop at dusk.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 612; // rooftop floor line
export const STEP = 1 / 60; // fixed simulation step (seconds)
export const GRAVITY = 2600;
export const WALK_FLOOR = 60; // left/right stage bounds for fighters
export const ROUND_TIME = 60; // seconds per round
export const ROUNDS_TO_WIN = 2; // best of 3

// Fighter roster. Each one is a different body plan, not a palette swap:
// speed changes walk and jump, reach changes attack range, power changes
// damage, and weight changes how far a hit knocks them back.
export const FIGHTERS = [
  {
    id: 'ember',
    name: 'EMBER',
    title: 'The Street Flame',
    color: '#ff5a3c',
    dark: '#c22e14',
    accent: '#ffb347',
    skin: '#f2c19b',
    hair: '#ff7a1a',
    speed: 330,
    jumpVel: 980,
    weight: 1.0, // knockback multiplier
    height: 148,
    width: 62,
    punch: { range: 72, damage: 6, startup: 5, active: 4, recovery: 9, knockback: 150, meter: 9 },
    kick: { range: 96, damage: 9, startup: 9, active: 5, recovery: 15, knockback: 260, meter: 12 },
    special: { range: 118, damage: 18, startup: 13, active: 6, recovery: 22, knockback: 520, meter: 0 },
    blurb: 'Fast fists, quick feet. Jab twice before they blink.',
  },
  {
    id: 'boulder',
    name: 'BOULDER',
    title: 'The Rooftop Wall',
    color: '#5b8dd9',
    dark: '#2c4f86',
    accent: '#9cc3ff',
    skin: '#d9a06b',
    hair: '#3a2e22',
    speed: 225,
    jumpVel: 860,
    weight: 0.55,
    height: 164,
    width: 82,
    punch: { range: 84, damage: 9, startup: 8, active: 5, recovery: 13, knockback: 210, meter: 10 },
    kick: { range: 118, damage: 13, startup: 12, active: 6, recovery: 20, knockback: 340, meter: 14 },
    special: { range: 138, damage: 24, startup: 16, active: 7, recovery: 26, knockback: 640, meter: 0 },
    blurb: 'Slow, heavy, unstoppable. One kick ends arguments.',
  },
  {
    id: 'volt',
    name: 'VOLT',
    title: 'The Live Wire',
    color: '#f5c518',
    dark: '#a8860a',
    accent: '#fff3a3',
    skin: '#e8b98d',
    hair: '#ffe94d',
    speed: 300,
    jumpVel: 1060,
    weight: 0.85,
    height: 142,
    width: 58,
    punch: { range: 66, damage: 5, startup: 4, active: 4, recovery: 8, knockback: 130, meter: 9 },
    kick: { range: 104, damage: 11, startup: 8, active: 5, recovery: 14, knockback: 300, meter: 13 },
    special: { range: 126, damage: 20, startup: 11, active: 6, recovery: 20, knockback: 560, meter: 0 },
    blurb: 'Floats like static, stings like a socket. Highest jumper.',
  },
];

// Keyboard map. Player 1 on the left hand, Player 2 on the right hand;
// nothing overlaps, and the keys are all on the home rows so two people
// can share one keyboard without elbowing each other.
export const CONTROLS = {
  p1: {
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
    punch: 'KeyF', kick: 'KeyG', special: 'KeyH',
    label: 'P1 — A/D move · W jump · S block · F punch · G kick · H special',
  },
  p2: {
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
    punch: 'KeyK', kick: 'KeyL', special: 'Semicolon',
    label: 'P2 — ←/→ move · ↑ jump · ↓ block · K punch · L kick · ; special',
  },
};

export const HITSTOP = { punch: 4, kick: 6, special: 10 }; // frozen frames on a clean hit
export const BLOCK_CHIP = 1; // damage through a block
export const METER_MAX = 100;
export const METER_ON_TAKING_HIT = 3;
export const METER_ON_BLOCKED_HIT = 5;
