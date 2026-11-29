// Rooftop Rumble — world.js: the match. Screens, rounds, timer, particles,
// the rooftop itself. One fixed step advances the whole fight; rendering
// only reads this state, so a staged screenshot is the same game in a
// genuine state.
import { FIGHTERS, GROUND_Y, ROUND_TIME, ROUNDS_TO_WIN, STEP, VIEW_W } from './config.js';
import { Fighter } from './fighter.js';
import { mulberry32 } from './random.js';

export const SCREENS = ['title', 'select', 'intro', 'fight', 'roundEnd', 'matchEnd'];

export class Match {
  constructor(seed, sounds) {
    this.seed = seed;
    this.sounds = sounds;
    this.rng = mulberry32(seed);
    this.screen = 'title';
    this.phaseT = 0; // seconds in this screen
    this.time = 0; // total match time (drives ambient animation)
    this.round = 1;
    this.wins = [0, 0];
    this.timer = ROUND_TIME;
    this.selections = [0, 1]; // Ember for P1, Boulder for P2
    this.locked = [false, false];
    this.fighters = [
      new Fighter(FIGHTERS[0], 440, 1),
      new Fighter(FIGHTERS[1], 840, -1),
    ];
    this.hitstop = 0; // frozen frames after a clean hit
    this.slowmo = 0; // seconds of 0.3x time left (KO drama)
    this.shake = 0; // screen-shake magnitude, decays
    this.banner = null; // { text, sub, t, dur, big }
    this.particles = [];
    this.floaters = [];
    this.paused = false;
    this.koDone = false; // the KO has been processed for this round
    this.roundWinner = -1; // 0, 1, or -1 for a draw
    this.selectBlink = 0;
    this.decor = this.buildDecor();
  }

  // Seeded rooftop dressing: skyline windows, string lights, puddles, birds.
  buildDecor() {
    const rng = mulberry32(this.seed * 7919 + 13);
    const buildings = [];
    let x = -40;
    while (x < VIEW_W + 40) {
      const w = 60 + rng() * 110;
      const h = 90 + rng() * 190;
      const windows = [];
      const cols = Math.floor(w / 26);
      const rows = Math.floor(h / 34);
      for (let c = 0; c < cols; c += 1) {
        for (let r = 0; r < rows; r += 1) {
          if (rng() < 0.42) windows.push({ cx: 12 + c * 26, cy: 14 + r * 34, warm: rng() < 0.7 });
        }
      }
      buildings.push({ x, w, h, windows, antenna: rng() < 0.4 });
      x += w + 8 + rng() * 30;
    }
    const bulbs = [];
    for (let i = 0; i <= 24; i += 1) {
      bulbs.push({ x: 40 + (i / 24) * (VIEW_W - 80), sag: 26 + Math.sin((i / 24) * Math.PI) * 34, hue: ['#ffd76a', '#ff5a3c', '#7ee0ff', '#b6ff7a'][i % 4], phase: rng() * Math.PI * 2 });
    }
    const birds = [];
    for (let i = 0; i < 3; i += 1) birds.push({ offset: rng() * 40, y: 90 + rng() * 130, speed: 26 + rng() * 22, size: 7 + rng() * 5 });
    return { buildings, bulbs, birds };
  }

  showBanner(text, sub, dur, big = true) {
    this.banner = { text, sub: sub ?? '', t: 0, dur, big };
  }

  spawnSparks(x, y, color, n, power = 1) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = (140 + Math.random() * 320) * power;
      this.particles.push({
        kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 0.28 + Math.random() * 0.22, maxLife: 0.5, size: 2 + Math.random() * 3, color,
      });
    }
  }

  spawnDust(x, y, n = 6) {
    for (let i = 0; i < n; i += 1) {
      this.particles.push({
        kind: 'dust', x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 4,
        vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40,
        life: 0.4 + Math.random() * 0.3, maxLife: 0.7, size: 3 + Math.random() * 5, color: '#b8a88f',
      });
    }
  }

  spawnConfetti() {
    const colors = ['#ff5a3c', '#ffd76a', '#7ee0ff', '#b6ff7a', '#ff8fd0'];
    for (let i = 0; i < 140; i += 1) {
      this.particles.push({
        kind: 'confetti', x: 100 + Math.random() * (VIEW_W - 200), y: -20 - Math.random() * 160,
        vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 120,
        life: 2.5 + Math.random() * 1.5, maxLife: 4, size: 4 + Math.random() * 5,
        color: colors[i % colors.length], spin: Math.random() * Math.PI * 2,
      });
    }
  }

  addFloater(x, y, text, color, size = 26) {
    this.floaters.push({ x, y, vy: -70, life: 0.8, maxLife: 0.8, text, color, size });
  }

  // What a landed hit looks and sounds like. Called from Fighter.takeHit.
  hitEffects({ blocked, damage, x, y, kind }) {
    if (blocked) {
      this.spawnSparks(x, y, '#9cc3ff', 8, 0.6);
      this.addFloater(x, y - 10, 'BLOCK', '#9cc3ff', 18);
      this.sounds.block();
      this.shake = Math.max(this.shake, 3);
      return;
    }
    const color = kind === 'special' ? '#ffe94d' : kind === 'kick' ? '#ffb347' : '#fff3a3';
    this.spawnSparks(x, y, color, kind === 'special' ? 26 : kind === 'kick' ? 16 : 10, kind === 'special' ? 1.6 : 1);
    this.addFloater(x, y - 14, String(damage), color, kind === 'special' ? 34 : 26);
    this.shake = Math.max(this.shake, kind === 'special' ? 14 : kind === 'kick' ? 8 : 5);
    if (kind === 'punch') this.sounds.punch();
    else if (kind === 'kick') this.sounds.kick();
    else this.sounds.special();
  }

  startMatch() {
    this.round = 1;
    this.wins = [0, 0];
    this.fighters = [
      new Fighter(FIGHTERS[this.selections[0]], 440, 1),
      new Fighter(FIGHTERS[this.selections[1]], 840, -1),
    ];
    this.startRound();
  }

  startRound() {
    this.fighters[0].reset(440, 1);
    this.fighters[1].reset(840, -1);
    this.timer = ROUND_TIME;
    this.hitstop = 0;
    this.slowmo = 0;
    this.koDone = false;
    this.roundWinner = -1;
    this.particles = [];
    this.floaters = [];
    this.screen = 'intro';
    this.phaseT = 0;
    this.showBanner(`ROUND ${this.round}`, 'First to 2 rounds takes the rooftop', 1.5);
  }

  endRound(winner) {
    this.roundWinner = winner;
    if (winner >= 0) this.wins[winner] += 1;
    this.screen = 'roundEnd';
    this.phaseT = 0;
    if (winner >= 0) {
      const name = this.fighters[winner].def.name;
      this.showBanner(`${name} TAKES ROUND ${this.round}`, winner === 0 ? 'Player 1' : 'Player 2', 2.2);
      this.sounds.cheer();
    } else {
      this.showBanner('DRAW', 'Nobody takes this round', 2.2);
    }
  }

  endMatch(winner) {
    this.screen = 'matchEnd';
    this.phaseT = 0;
    this.banner = null; // a round banner must not bleed into the result
    this.fighters[winner].victory = true;
    this.spawnConfetti();
    this.sounds.cheer();
    // No banner here: drawMatchEnd paints the result itself.
  }

  // One fixed step. `input` is { p1, p2, ui } where ui is a function that
  // answers and clears one-shot keys: ui('Enter'), ui('KeyR'), ui('Escape').
  step(input) {
    this.phaseT += STEP;
    this.time += STEP;
    if (this.banner) {
      this.banner.t += STEP;
      if (this.banner.t >= this.banner.dur) this.banner = null;
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - STEP * 26);
    this.updateParticles(STEP);
    this.updateFloaters(STEP);

    if (this.screen === 'title') {
      this.idleFighters(STEP);
      if (input.ui('Enter') || input.ui('Space')) {
        this.sounds.ensure();
        this.sounds.select();
        this.screen = 'select';
        this.phaseT = 0;
        this.locked = [false, false];
      }
      return;
    }

    if (this.screen === 'select') {
      this.selectBlink += STEP;
      this.idleFighters(STEP);
      // Player 1 cycles with A/D, locks with F. Player 2 with arrows and K.
      if (!this.locked[0]) {
        if (input.edge('KeyA')) { this.selections[0] = (this.selections[0] + FIGHTERS.length - 1) % FIGHTERS.length; this.sounds.select(); }
        if (input.edge('KeyD')) { this.selections[0] = (this.selections[0] + 1) % FIGHTERS.length; this.sounds.select(); }
        if (input.edge('KeyF')) { this.locked[0] = true; this.sounds.lock(); }
      }
      if (!this.locked[1]) {
        if (input.edge('ArrowLeft')) { this.selections[1] = (this.selections[1] + FIGHTERS.length - 1) % FIGHTERS.length; this.sounds.select(); }
        if (input.edge('ArrowRight')) { this.selections[1] = (this.selections[1] + 1) % FIGHTERS.length; this.sounds.select(); }
        if (input.edge('KeyK')) { this.locked[1] = true; this.sounds.lock(); }
      }
      if (input.ui('Enter')) {
        this.locked = [true, true];
        this.sounds.lock();
      }
      if (input.ui('Escape')) {
        this.screen = 'title';
        this.phaseT = 0;
        return;
      }
      // Preview the current picks on the stage behind the panels.
      this.fighters[0].def = FIGHTERS[this.selections[0]];
      this.fighters[1].def = FIGHTERS[this.selections[1]];
      if (this.locked[0] && this.locked[1]) {
        this.startMatch();
      }
      return;
    }

    if (this.screen === 'intro') {
      if (this.phaseT > 0.9 && !this.introBell) {
        this.introBell = true;
        this.showBanner('FIGHT!', '', 0.7);
        this.sounds.bell();
      }
      if (this.phaseT >= 1.6) {
        this.screen = 'fight';
        this.phaseT = 0;
        this.introBell = false;
      }
      return;
    }

    if (this.screen === 'fight') {
      if (input.ui('Escape')) {
        this.paused = !this.paused;
        return;
      }
      if (this.paused) return;
      this.timer -= STEP;
      if (this.timer <= 0) {
        this.timer = 0;
        const [a, b] = this.fighters;
        const winner = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
        if (winner >= 0) {
          this.fighters[winner].victory = true;
          this.fighters[1 - winner].knockOut();
        }
        this.endRound(winner);
        return;
      }
      this.stepFight(input, STEP);
      return;
    }

    if (this.screen === 'roundEnd') {
      // Let the loser lie and the winner celebrate.
      this.idleFighters(STEP);
      if (this.phaseT >= 2.4) {
        if (this.wins[0] >= ROUNDS_TO_WIN || this.wins[1] >= ROUNDS_TO_WIN) {
          this.endMatch(this.wins[0] >= ROUNDS_TO_WIN ? 0 : 1);
        } else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }

    if (this.screen === 'matchEnd') {
      this.idleFighters(STEP);
      if (this.phaseT > 0.4 && this.particles.length === 0 && this.phaseT < 1) this.spawnConfetti();
      if (input.ui('KeyR')) {
        this.sounds.select();
        this.startMatch();
        return;
      }
      if (input.ui('Enter')) {
        this.screen = 'title';
        this.phaseT = 0;
        this.wins = [0, 0];
        this.round = 1;
        this.fighters = [
          new Fighter(FIGHTERS[this.selections[0]], 440, 1),
          new Fighter(FIGHTERS[this.selections[1]], 840, -1),
        ];
      }
      return;
    }
  }

  // The fighting step: hitstop freezes the fighters, KO slow-mo stretches
  // the drama, and the attacks resolve against each other.
  stepFight(input, dt) {
    const scale = this.slowmo > 0 ? 0.3 : 1;
    if (this.slowmo > 0) this.slowmo -= dt;
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      return;
    }
    const sdt = dt * scale;
    const [a, b] = this.fighters;
    a.update(sdt, input.p1, b);
    b.update(sdt, input.p2, a);
    // Separate bodies that walked into each other.
    const overlap = (a.w + b.w) / 2 - Math.abs(a.x - b.x);
    if (overlap > 0 && a.y > GROUND_Y - a.h && b.y > GROUND_Y - b.h) {
      const push = overlap / 2;
      const dir = a.x <= b.x ? -1 : 1;
      a.x += dir * push;
      b.x -= dir * push;
      a.clampToStage();
      b.clampToStage();
    }
    const effects = (e) => this.hitEffects(e);
    this.hitstop += a.resolveAttack(b, effects);
    this.hitstop += b.resolveAttack(a, effects);
    // A fighter at 0 hp is knocked out for real: slow motion, K.O. banner.
    for (let i = 0; i < 2; i += 1) {
      const f = this.fighters[i];
      if (f.hp <= 0 && !this.koDone) {
        this.koDone = true;
        f.knockOut();
        this.fighters[1 - i].victory = true;
        this.slowmo = 1.1;
        this.shake = 16;
        this.showBanner('K.O.!', `${this.fighters[1 - i].def.name} lands the final blow`, 1.5);
        this.sounds.ko();
        this.koAt = this.time;
      }
    }
    if (this.koDone && this.time - (this.koAt ?? 0) > 1.5) {
      this.fighters[0].victory = false;
      this.fighters[1].victory = false;
      this.endRound(this.fighters[0].hp <= 0 ? 1 : 0);
    }
  }

  // Idle bobbing for the title/select/match-end screens: fighters stand
  // on the stage and breathe, facing each other. A knocked-out fighter
  // keeps falling and settling instead of freezing mid-air.
  idleFighters(dt) {
    for (const f of this.fighters) {
      f.stateT += dt;
      f.walkPhase += dt * 2;
      if (f.state === 'ko') {
        f.koPose = Math.min(1, f.koPose + dt * 2.2);
        if (!f.onGround) {
          f.vy += 2600 * dt;
          f.y += f.vy * dt;
          if (f.y >= GROUND_Y) { f.y = GROUND_Y; f.vy = 0; f.onGround = true; }
        }
        f.vx *= 0.86;
        f.x += f.vx * dt;
        f.clampToStage();
        continue;
      }
      f.state = 'idle';
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') p.vy += 500 * dt;
      if (p.kind === 'confetti') { p.vy = Math.min(p.vy + 30 * dt, 200); p.spin += dt * 6; p.vx = Math.sin(p.life * 5 + p.spin) * 30; }
      if (p.kind === 'dust') p.vy -= 20 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  updateFloaters(dt) {
    for (const f of this.floaters) {
      f.life -= dt;
      f.y += f.vy * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  // A plain snapshot for the play-test harness and the shot readiness flag.
  snapshot() {
    return {
      screen: this.screen,
      round: this.round,
      wins: [...this.wins],
      timer: Math.ceil(this.timer),
      hp: [this.fighters[0].hp, this.fighters[1].hp],
      meter: [Math.round(this.fighters[0].meter), Math.round(this.fighters[1].meter)],
      states: [this.fighters[0].state, this.fighters[1].state],
      paused: this.paused,
      banner: this.banner ? this.banner.text : null,
      particles: this.particles.length,
    };
  }
}
