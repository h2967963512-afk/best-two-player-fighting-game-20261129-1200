// Rooftop Rumble — input.js: the shared keyboard. Two players, one keyboard:
// held keys are levels, attack keys are edges (true for exactly one step).
// Also carries the one-shot UI keys (Enter, R, M, Escape) the match reads.
import { CONTROLS } from './config.js';

export class Keyboard {
  constructor() {
    this.held = new Set();
    this.pressed = new Set(); // codes pressed since the last step was consumed
    this.uiPressed = new Set();
    this.onKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.key)) e.preventDefault();
      if (!e.repeat) {
        this.pressed.add(e.code);
        this.uiPressed.add(e.code);
      }
      this.held.add(e.code);
    };
    this.onKeyUp = (e) => { this.held.delete(e.code); };
    this.onBlur = () => { this.held.clear(); this.pressed.clear(); };
  }

  attach() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  detach() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  playerInput(which) {
    const c = CONTROLS[which];
    return {
      left: this.held.has(c.left),
      right: this.held.has(c.right),
      jump: this.pressed.has(c.jump),
      block: this.held.has(c.block),
      punch: this.pressed.has(c.punch),
      kick: this.pressed.has(c.kick),
      special: this.pressed.has(c.special),
    };
  }

  // Read and clear a UI key (Enter, KeyR, KeyM, Escape) pressed since last read.
  takeUi(code) {
    if (this.uiPressed.has(code)) { this.uiPressed.delete(code); return true; }
    return false;
  }

  // Edge read for a gameplay code (used by the fighter-select screen).
  takePressed(code) {
    if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
    return false;
  }

  // Called after each simulation step so attack edges fire once.
  consumeEdges() {
    this.pressed.clear();
  }

  clearUi() { this.uiPressed.clear(); }
}
