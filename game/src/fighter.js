// Rooftop Rumble — fighter.js: one fighter's body, state machine and hits.
// A fighter is a position, a velocity, a facing and a small state machine:
// idle | walk | jump | attack | block | hit | ko. Attacks are data from
// config.js; the active frames of an attack carry a hit box, and a hit
// lands once per swing against a fighter it overlaps.
import { GRAVITY, GROUND_Y, WALK_FLOOR, VIEW_W, HITSTOP, BLOCK_CHIP, METER_MAX, METER_ON_TAKING_HIT, METER_ON_BLOCKED_HIT } from './config.js';

export class Fighter {
  constructor(def, x, facing) {
    this.def = def;
    this.x = x;
    this.y = GROUND_Y; // feet on the floor
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 = faces right, -1 = faces left
    this.hp = 100;
    this.meter = 0;
    this.state = 'idle';
    this.stateT = 0; // seconds in this state
    this.attack = null; // { kind, def, frame, hasHit, whiffed }
    this.hitstun = 0; // seconds left of hit stun
    this.blockstun = 0;
    this.onGround = true;
    this.walkPhase = 0;
    this.koPose = 0; // 0..1 fall-over progress when knocked out
    this.victory = false;
    this.flash = 0; // white flash timer after taking a hit
  }

  get w() { return this.def.width; }
  get h() { return this.def.height; }
  get busy() { return this.attack !== null || this.hitstun > 0 || this.blockstun > 0 || this.state === 'ko'; }

  frontX() { return this.x + this.facing * this.w * 0.5; }

  // The attack's hit box while its active frames run, else null.
  hitBox() {
    if (!this.attack) return null;
    const a = this.attack;
    const frame = a.frame;
    if (frame < a.def.startup || frame >= a.def.startup + a.def.active) return null;
    const reach = a.def.range;
    const top = this.y - this.h - 6;
    const bottom = this.y - 8;
    const x0 = this.facing === 1 ? this.x + this.w * 0.3 : this.x - this.w * 0.3 - reach;
    return { x: x0, y: top, w: reach, h: bottom - top };
  }

  bodyBox() {
    return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h };
  }

  startAttack(kind) {
    const def = this.def[kind];
    if (!def) return false;
    if (kind === 'special' && this.meter < METER_MAX) return false;
    if (kind === 'special') this.meter = 0;
    this.attack = { kind, def, frame: 0, hasHit: false };
    this.state = 'attack';
    this.stateT = 0;
    this.vx = 0;
    return true;
  }

  takeHit(attackDef, attacker, kind, effects) {
    const blocking = this.state === 'block' && this.onGround && this.facing === -attacker.facing;
    if (blocking) {
      this.hp = Math.max(0, this.hp - BLOCK_CHIP);
      this.blockstun = 0.28;
      this.state = 'block';
      this.meter = Math.min(METER_MAX, this.meter + METER_ON_BLOCKED_HIT);
      this.vx = attacker.facing * 90 * this.def.weight;
      effects({ blocked: true, damage: BLOCK_CHIP, x: this.frontX(), y: this.y - this.h * 0.6, kind });
      return 'blocked';
    }
    this.hp = Math.max(0, this.hp - attackDef.damage);
    this.hitstun = attackDef.damage >= 18 ? 0.55 : 0.34;
    this.state = 'hit';
    this.stateT = 0;
    this.attack = null;
    this.flash = 0.12;
    this.meter = Math.min(METER_MAX, this.meter + METER_ON_TAKING_HIT);
    this.vx = attacker.facing * attackDef.knockback * this.def.weight;
    if (!this.onGround) this.vy = -220;
    effects({ blocked: false, damage: attackDef.damage, x: this.frontX(), y: this.y - this.h * 0.6, kind });
    return 'hit';
  }

  // One fixed step of input. `input` is { left, right, jump, block, punch, kick, special }
  // with edge-triggered attack keys (true only on the frame pressed).
  update(dt, input, opponent) {
    this.stateT += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.state === 'ko') {
      this.koPose = Math.min(1, this.koPose + dt * 2.2);
      this.vx *= 0.86;
      this.x += this.vx * dt;
      this.clampToStage();
      return;
    }
    if (this.hitstun > 0) {
      this.hitstun -= dt;
      if (this.hitstun <= 0) { this.state = this.onGround ? 'idle' : 'jump'; this.stateT = 0; }
    } else if (this.blockstun > 0) {
      this.blockstun -= dt;
      if (this.blockstun <= 0) { this.state = 'idle'; this.stateT = 0; }
    }

    // Face the opponent whenever free to act.
    if (!this.busy) this.facing = opponent.x >= this.x ? 1 : -1;

    if (this.attack) {
      const a = this.attack;
      a.frame += 1;
      const total = a.def.startup + a.def.active + a.def.recovery;
      if (a.frame >= total) { this.attack = null; this.state = this.onGround ? 'idle' : 'jump'; this.stateT = 0; }
    } else if (this.hitstun <= 0 && this.blockstun <= 0) {
      if (input.block && this.onGround) {
        if (this.state !== 'block') { this.state = 'block'; this.stateT = 0; }
        this.vx = 0;
      } else if (input.punch) {
        this.startAttack('punch');
      } else if (input.kick) {
        this.startAttack('kick');
      } else if (input.special) {
        if (!this.startAttack('special')) {
          // Not enough meter: a wasted flick of the wrist, nothing happens.
        }
      } else if (input.jump && this.onGround) {
        this.vy = -this.def.jumpVel;
        this.onGround = false;
        this.state = 'jump';
        this.stateT = 0;
      } else if (input.left || input.right) {
        const dir = input.left ? -1 : 1;
        this.vx = dir * this.def.speed;
        if (this.onGround) {
          if (this.state !== 'walk') { this.state = 'walk'; this.stateT = 0; }
          this.walkPhase += dt * 11;
        }
      } else {
        this.vx = 0;
        if (this.onGround && this.state !== 'idle') { this.state = 'idle'; this.stateT = 0; }
      }
    }

    // Air attacks keep their forward drift; grounded attacks plant the feet.
    if (!this.onGround) this.vy += GRAVITY * dt;
    if (this.attack && this.onGround) this.vx = 0;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y >= GROUND_Y) {
      this.y = GROUND_Y;
      this.vy = 0;
      if (!this.onGround) {
        this.onGround = true;
        if (!this.attack && this.hitstun <= 0) { this.state = 'idle'; this.stateT = 0; }
      }
    }
    this.clampToStage();
  }

  clampToStage() {
    const half = this.w / 2;
    this.x = Math.max(WALK_FLOOR + half, Math.min(VIEW_W - WALK_FLOOR - half, this.x));
  }

  // Resolve this fighter's active attack against the opponent. Returns the
  // hitstop frames to apply, or 0 when nothing landed.
  resolveAttack(opponent, effects) {
    const box = this.hitBox();
    if (!box || this.attack.hasHit) return 0;
    const body = opponent.bodyBox();
    const overlap = box.x < body.x + body.w && box.x + box.w > body.x
      && box.y < body.y + body.h && box.y + box.h > body.y;
    if (!overlap) return 0;
    this.attack.hasHit = true;
    const result = opponent.takeHit(this.attack.def, this, this.attack.kind, effects);
    if (result === 'blocked') return 2;
    this.meter = Math.min(METER_MAX, this.meter + this.attack.def.meter);
    return HITSTOP[this.attack.kind] ?? 4;
  }

  knockOut() {
    this.state = 'ko';
    this.stateT = 0;
    this.attack = null;
    this.hitstun = 0;
    this.blockstun = 0;
    this.koPose = 0;
    this.vy = -260;
    this.onGround = false;
  }

  reset(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = 100;
    this.meter = 0;
    this.state = 'idle';
    this.stateT = 0;
    this.attack = null;
    this.hitstun = 0;
    this.blockstun = 0;
    this.onGround = true;
    this.koPose = 0;
    this.victory = false;
    this.flash = 0;
  }
}
