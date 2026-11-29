// Rooftop Rumble — render.js: everything the eye sees, drawn on one canvas.
// The stage is a neon rooftop at dusk; the fighters are vector characters
// with a pose for every state, so the screenshots read at a glance.
import { FIGHTERS, GROUND_Y, VIEW_H, VIEW_W } from './config.js';

const ghostHp = new WeakMap(); // displayed hp eases toward real hp

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function text(ctx, s, x, y, size, color, weight = 800, align = 'center', font = 'system-ui, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 8);
  ctx.strokeStyle = 'rgba(10, 8, 24, 0.85)';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

export function render(ctx, match) {
  ctx.save();
  if (match.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  drawStage(ctx, match);
  // Fighters are drawn back-to-front by y; both stand on the same floor.
  const [a, b] = match.fighters;
  drawFighter(ctx, a, match);
  drawFighter(ctx, b, match);
  drawParticles(ctx, match);
  drawFloaters(ctx, match);
  drawHud(ctx, match);
  if (match.screen === 'title') drawTitle(ctx, match);
  if (match.screen === 'select') drawSelect(ctx, match);
  if (match.paused) drawPaused(ctx);
  if (match.screen === 'matchEnd') drawMatchEnd(ctx, match);
  if (match.banner) drawBanner(ctx, match);
  ctx.restore();
}

// ---- the rooftop -------------------------------------------------------

function drawStage(ctx, match) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#1b1040');
  sky.addColorStop(0.45, '#4b2166');
  sky.addColorStop(0.75, '#c94b6d');
  sky.addColorStop(1, '#ff9a56');
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, VIEW_W + 40, GROUND_Y + 20);
  // Low sun.
  const sun = ctx.createRadialGradient(980, 430, 10, 980, 430, 130);
  sun.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
  sun.addColorStop(0.4, 'rgba(255, 150, 80, 0.55)');
  sun.addColorStop(1, 'rgba(255, 150, 80, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(820, 280, 320, 300);
  ctx.fillStyle = '#ffd678';
  ctx.beginPath();
  ctx.arc(980, 430, 42, 0, Math.PI * 2);
  ctx.fill();
  // Skyline.
  for (const b of match.decor.buildings) {
    const top = GROUND_Y - 40 - b.h;
    ctx.fillStyle = '#221840';
    ctx.fillRect(b.x, top, b.w, b.h + 40);
    ctx.fillStyle = '#2e2150';
    ctx.fillRect(b.x, top, b.w, 4);
    for (const w of b.windows) {
      ctx.fillStyle = w.warm ? 'rgba(255, 205, 110, 0.85)' : 'rgba(140, 220, 255, 0.8)';
      ctx.fillRect(b.x + w.cx, top + w.cy, 12, 16);
    }
    if (b.antenna) {
      ctx.strokeStyle = '#221840';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x + b.w / 2, top);
      ctx.lineTo(b.x + b.w / 2, top - 26);
      ctx.stroke();
      ctx.fillStyle = '#ff5a3c';
      ctx.beginPath();
      ctx.arc(b.x + b.w / 2, top - 28, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // String lights across the open sky, below the HUD band.
  ctx.strokeStyle = 'rgba(20, 12, 40, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 150);
  for (const bulb of match.decor.bulbs) ctx.lineTo(bulb.x, 150 + bulb.sag);
  ctx.lineTo(VIEW_W - 20, 150);
  ctx.stroke();
  for (const bulb of match.decor.bulbs) {
    const tw = 0.65 + 0.35 * Math.sin(match.time * 2.4 + bulb.phase);
    ctx.fillStyle = bulb.hue;
    ctx.globalAlpha = tw;
    ctx.beginPath();
    ctx.arc(bulb.x, 150 + bulb.sag + 7, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Birds crossing the sky, on a seeded schedule.
  ctx.strokeStyle = 'rgba(30, 16, 50, 0.8)';
  ctx.lineWidth = 2;
  for (const bird of match.decor.birds) {
    const period = 55;
    const t = ((match.time + bird.offset) % period) / period;
    const bx = -40 + t * (VIEW_W + 80);
    const flap = Math.sin(match.time * 9 + bird.offset) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - bird.size, bird.y + flap);
    ctx.quadraticCurveTo(bx, bird.y - 4, bx + bird.size, bird.y + flap);
    ctx.stroke();
  }
  // Rooftop floor.
  const floor = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
  floor.addColorStop(0, '#3a2f52');
  floor.addColorStop(0.12, '#2c2340');
  floor.addColorStop(1, '#171226');
  ctx.fillStyle = floor;
  ctx.fillRect(-20, GROUND_Y, VIEW_W + 40, VIEW_H - GROUND_Y + 20);
  ctx.fillStyle = '#ff9a56';
  ctx.globalAlpha = 0.25;
  ctx.fillRect(-20, GROUND_Y, VIEW_W + 40, 3);
  ctx.globalAlpha = 1;
  // Floor seams and a puddle catching the neon.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 2;
  for (const sx of [220, 520, 820, 1080]) {
    ctx.beginPath();
    ctx.moveTo(sx, GROUND_Y + 8);
    ctx.lineTo(sx - 24, VIEW_H);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(126, 224, 255, 0.16)';
  ctx.beginPath();
  ctx.ellipse(880, 668, 120, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 90, 60, 0.14)';
  ctx.beginPath();
  ctx.ellipse(320, 676, 90, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Roof props: AC unit, antenna mast, neon sign.
  ctx.fillStyle = '#241c38';
  rr(ctx, 84, GROUND_Y - 58, 92, 58, 6);
  ctx.fill();
  ctx.fillStyle = '#171226';
  ctx.fillRect(96, GROUND_Y - 48, 68, 8);
  ctx.fillRect(96, GROUND_Y - 32, 68, 8);
  ctx.strokeStyle = '#241c38';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(1190, GROUND_Y);
  ctx.lineTo(1190, GROUND_Y - 120);
  ctx.stroke();
  ctx.strokeStyle = '#ff5a3c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(1190, GROUND_Y - 120);
  ctx.lineTo(1160, GROUND_Y - 88);
  ctx.moveTo(1190, GROUND_Y - 120);
  ctx.lineTo(1220, GROUND_Y - 88);
  ctx.stroke();
  // Neon sign: only on the title and select screens, where the HUD is away.
  if (match.screen === 'title' || match.screen === 'select') {
    ctx.save();
    ctx.translate(640, 108);
    ctx.rotate(-0.02);
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#ff5a3c';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('★ ROOFTOP RUMBLE ★', 0, 0);
    ctx.restore();
  }
}

// ---- fighters ----------------------------------------------------------

function drawFighter(ctx, f, match) {
  const def = f.def;
  const h = def.height;
  const w = def.width;
  // Bodies are drawn in a 108-tall base space, then scaled to the fighter's
  // real height so Ember, Boulder and Volt share one pose language.
  const s = h / 108;
  const baseW = w / s;
  ctx.save();
  ctx.translate(f.x, f.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, w * 0.75, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (f.state === 'ko') {
    // Lying flat, knocked out: rotate the whole body down.
    ctx.rotate(-f.facing * f.koPose * Math.PI * 0.5 * 0.94);
    ctx.scale(f.facing * s, s);
    drawBody(ctx, f, def, 108, baseW, true);
    ctx.restore();
    // Dizzy stars circling the head.
    if (f.koPose > 0.6) {
      const hx = f.x - f.facing * (h * 0.55);
      for (let i = 0; i < 3; i += 1) {
        const a = match.time * 2.5 + (i * Math.PI * 2) / 3;
        const sx = hx + Math.cos(a) * 26;
        const sy = f.y - 26 + Math.sin(a) * 10;
        text(ctx, '✦', sx, sy, 16, '#ffd76a');
      }
    }
    return;
  }

  ctx.scale(f.facing * s, s);
  const bob = f.state === 'walk' ? Math.abs(Math.sin(f.walkPhase)) * 3 : Math.sin(f.stateT * 2.2) * 1.5;
  ctx.translate(0, -bob);
  if (f.state === 'hit') ctx.rotate(-0.12);
  if (f.state === 'block') ctx.rotate(0.06);
  if (f.attack) {
    const a = f.attack;
    const total = a.def.startup + a.def.active + a.def.recovery;
    const p = a.frame / total;
    ctx.rotate(0.1 * Math.sin(p * Math.PI));
  }
  if (f.victory) {
    ctx.translate(0, -Math.abs(Math.sin(f.stateT * 5)) * 10);
    ctx.rotate(Math.sin(f.stateT * 5) * 0.05);
  }
  // Special-ready aura.
  if (f.meter >= 100 && f.state !== 'ko') {
    const pulse = 0.5 + 0.3 * Math.sin(match.time * 6);
    ctx.save();
    ctx.globalAlpha = pulse * 0.55;
    ctx.fillStyle = '#ffe94d';
    ctx.beginPath();
    ctx.ellipse(0, -54, baseW * 0.95, 67, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  drawBody(ctx, f, def, 108, baseW, false);
  ctx.restore();
  if (f.flash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.7, f.flash * 6);
    ctx.fillStyle = '#ffffff';
    ctx.translate(f.x, f.y - h / 2);
    ctx.fillRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8);
    ctx.restore();
  }
}

function drawBody(ctx, f, def, h, w, lying) {
  const skin = def.skin;
  const jacket = def.color;
  const dark = def.dark;
  const pants = '#2b2f45';
  const shoe = '#1a1426';
  const hipY = -h * 0.42;
  const shoulderY = -h * 0.78;
  const headY = -h * 0.88;
  const headR = 13;
  const attack = f.attack;
  const attackP = attack ? attack.frame / (attack.def.startup + attack.def.active + attack.def.recovery) : 0;
  const active = attack && attack.frame >= attack.def.startup && attack.frame < attack.def.startup + attack.def.active;
  const reach = attack ? attack.def.range : 0;

  // Legs.
  const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 10 : 0;
  if (f.state === 'jump') {
    limb(ctx, -6, hipY, -14, hipY + 26, 9, pants);
    limb(ctx, 6, hipY, 16, hipY + 22, 9, pants);
    limb(ctx, -14, hipY + 26, -22, hipY + 30, 7, shoe);
    limb(ctx, 16, hipY + 22, 24, hipY + 26, 7, shoe);
  } else if (f.state === 'block') {
    limb(ctx, -6, hipY, -16, 0, 10, pants);
    limb(ctx, 6, hipY, 10, -2, 10, pants);
    limb(ctx, -16, 0, -24, 0, 7, shoe);
    limb(ctx, 10, -2, 20, 0, 7, shoe);
  } else if (attack && attack.kind === 'kick') {
    const ext = active ? reach : reach * 0.55 * Math.sin(Math.min(1, attackP * 1.4) * Math.PI);
    limb(ctx, -6, hipY, -14, 0, 10, pants);
    limb(ctx, 6, hipY, 6 + ext, hipY + 16, 10, pants);
    limb(ctx, -14, 0, -22, 0, 7, shoe);
    limb(ctx, 6 + ext, hipY + 16, 14 + ext, hipY + 18, 8, shoe);
  } else {
    limb(ctx, -6, hipY, -8 + legSwing, 0, 10, pants);
    limb(ctx, 6, hipY, 8 - legSwing, 0, 10, pants);
    limb(ctx, -8 + legSwing, 0, -16 + legSwing, 0, 7, shoe);
    limb(ctx, 8 - legSwing, 0, 16 - legSwing, 0, 7, shoe);
  }

  // Torso: jacket with belt and trim.
  ctx.fillStyle = jacket;
  rr(ctx, -w / 2, shoulderY, w, hipY - shoulderY + 6, 8);
  ctx.fill();
  ctx.fillStyle = dark;
  ctx.fillRect(-w / 2, hipY - 2, w, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-w / 2 + 4, shoulderY + 4, 5, hipY - shoulderY - 4);

  // Arms.
  const shoulderX = 2;
  const guardY = shoulderY + 12;
  if (f.victory) {
    limb(ctx, shoulderX, guardY, 16, guardY - 34, 8, jacket);
    limb(ctx, 16, guardY - 34, 20, guardY - 46, 7, skin);
    limb(ctx, -shoulderX, guardY, -14, guardY - 6, 8, jacket);
    limb(ctx, -14, guardY - 6, -8, guardY + 4, 7, skin);
  } else if (f.state === 'block') {
    limb(ctx, shoulderX, guardY, 18, guardY + 2, 8, jacket);
    limb(ctx, 18, guardY + 2, 14, guardY - 12, 7, skin);
    limb(ctx, -shoulderX, guardY, 14, guardY + 8, 8, dark);
    limb(ctx, 14, guardY + 8, 10, guardY - 6, 7, skin);
  } else if (attack && attack.kind === 'punch') {
    const ext = active ? reach : reach * 0.6 * Math.sin(Math.min(1, attackP * 1.4) * Math.PI);
    limb(ctx, shoulderX, guardY, shoulderX + ext, guardY - 2, 8, jacket);
    limb(ctx, shoulderX + ext, guardY - 2, shoulderX + ext + 10, guardY - 2, 9, skin);
    limb(ctx, -shoulderX, guardY, -12, guardY + 2, 8, jacket);
    limb(ctx, -12, guardY + 2, -6, guardY - 8, 7, skin);
  } else if (attack && attack.kind === 'special') {
    const ext = active ? reach : reach * 0.6 * Math.sin(Math.min(1, attackP * 1.4) * Math.PI);
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = '#ffe94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(shoulderX + ext + 8, guardY - 2, 16 + 6 * Math.sin(attackP * 20), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    limb(ctx, shoulderX, guardY, shoulderX + ext, guardY - 2, 9, jacket);
    limb(ctx, shoulderX + ext, guardY - 2, shoulderX + ext + 10, guardY - 2, 10, skin);
    limb(ctx, -shoulderX, guardY, -12, guardY + 2, 8, jacket);
    limb(ctx, -12, guardY + 2, -6, guardY - 8, 7, skin);
  } else if (attack && attack.kind === 'kick') {
    limb(ctx, shoulderX, guardY, 14, guardY - 10, 8, jacket);
    limb(ctx, 14, guardY - 10, 20, guardY - 20, 7, skin);
    limb(ctx, -shoulderX, guardY, -14, guardY + 4, 8, jacket);
    limb(ctx, -14, guardY + 4, -6, guardY - 6, 7, skin);
  } else {
    // Guard: fists up by the chin.
    limb(ctx, shoulderX, guardY, 14, guardY - 12, 8, jacket);
    limb(ctx, 14, guardY - 12, 10, guardY - 20, 7, skin);
    limb(ctx, -shoulderX, guardY, -12, guardY - 4, 8, jacket);
    limb(ctx, -12, guardY - 4, -4, guardY - 14, 7, skin);
  }

  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(2, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  // Hair per fighter.
  ctx.fillStyle = def.hair;
  if (def.id === 'ember') {
    ctx.beginPath();
    ctx.moveTo(-10, headY - 6);
    ctx.quadraticCurveTo(-14, headY - 26, -4, headY - 18);
    ctx.quadraticCurveTo(0, headY - 30, 4, headY - 18);
    ctx.quadraticCurveTo(12, headY - 24, 12, headY - 6);
    ctx.quadraticCurveTo(4, headY - 12, -10, headY - 6);
    ctx.fill();
  } else if (def.id === 'boulder') {
    ctx.fillRect(-11, headY - headR - 2, 26, 7);
    ctx.fillRect(-11, headY - headR - 2, 5, 12);
  } else {
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 5 - 2, headY - 8);
      ctx.lineTo(i * 5, headY - 24 - Math.abs(i) * -2);
      ctx.lineTo(i * 5 + 3, headY - 8);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Eyes: determined, looking toward the opponent.
  ctx.fillStyle = '#1a1426';
  ctx.beginPath();
  ctx.arc(7, headY - 2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1a1426';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(3, headY - 7);
  ctx.lineTo(11, headY - 5);
  ctx.stroke();
  // Headband in the fighter's accent colour.
  ctx.fillStyle = def.accent;
  ctx.fillRect(-11, headY - 9, 26, 4);
  if (lying) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('× ×', 2, headY - 16);
  }
}

// ---- particles and floaters ---------------------------------------------

function drawParticles(ctx, match) {
  for (const p of match.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'spark') {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'dust') {
      ctx.save();
      ctx.globalAlpha = a * 0.6;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.kind === 'confetti') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.5);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
  }
}

function drawFloaters(ctx, match) {
  for (const f of match.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    text(ctx, f.text, f.x, f.y, f.size, f.color);
    ctx.restore();
  }
}

// ---- HUD -----------------------------------------------------------------

function drawHud(ctx, match) {
  if (match.screen === 'title' || match.screen === 'select') return;
  const [a, b] = match.fighters;
  const barW = 470;
  const barH = 26;
  const y = 26;
  // Health bars with a trailing ghost of recent damage.
  drawHealthBar(ctx, 40, y, barW, barH, a, false);
  drawHealthBar(ctx, VIEW_W - 40 - barW, y, barW, barH, b, true);
  // Names and round pips.
  text(ctx, `${a.def.name}  ·  P1`, 40, y + barH + 22, 19, '#ffffff', 800, 'left');
  text(ctx, `P2  ·  ${b.def.name}`, VIEW_W - 40, y + barH + 22, 19, '#ffffff', 800, 'right');
  drawPips(ctx, 40, y + barH + 44, match.wins[0], a.def.color);
  drawPips(ctx, VIEW_W - 40, y + barH + 44, match.wins[1], b.def.color, true);
  // Timer.
  ctx.fillStyle = '#171226';
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, y + barH / 2 + 4, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, String(Math.max(0, Math.ceil(match.timer))), VIEW_W / 2, y + barH / 2 + 5, 26, '#ffffff');
  // Meter bars under the health bars.
  drawMeter(ctx, 40, y + barH + 62, barW, a);
  drawMeter(ctx, VIEW_W - 40 - barW, y + barH + 62, barW, b, true);
  // Controls reminder, small, at the floor line.
  if (match.screen === 'fight' || match.screen === 'intro') {
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('P1  A/D move · W jump · S block · F punch · G kick · H special', 40, VIEW_H - 16);
    ctx.textAlign = 'right';
    ctx.fillText('P2  ←/→ move · ↑ jump · ↓ block · K punch · L kick · ; special', VIEW_W - 40, VIEW_H - 16);
  }
}

function drawHealthBar(ctx, x, y, w, h, f, flip) {
  const shown = ghostHp.get(f) ?? f.hp;
  const eased = shown + (f.hp - shown) * 0.12;
  ghostHp.set(f, eased);
  ctx.fillStyle = 'rgba(10, 8, 24, 0.8)';
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 6);
  ctx.fill();
  // Ghost (recent damage, white-yellow) then the live bar.
  const ghostW = (w * Math.max(0, eased)) / 100;
  const liveW = (w * Math.max(0, f.hp)) / 100;
  ctx.fillStyle = '#ffe9a3';
  if (flip) ctx.fillRect(x + w - ghostW, y, ghostW, h);
  else ctx.fillRect(x, y, ghostW, h);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (flip) { grad.addColorStop(0, '#7ee0ff'); grad.addColorStop(1, '#2f7fd0'); }
  else { grad.addColorStop(0, '#ff8a5c'); grad.addColorStop(1, '#e5322d'); }
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - liveW, y, liveW, h);
  else ctx.fillRect(x, y, liveW, h);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x, y, w, 4);
  // Low-health pulse.
  if (f.hp <= 25 && f.hp > 0) {
    ctx.strokeStyle = `rgba(255, 60, 60, ${0.5 + 0.4 * Math.sin(Date.now() / 150)})`;
    ctx.lineWidth = 2;
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 6);
    ctx.stroke();
  }
}

function drawPips(ctx, x, y, wins, color, right = false) {
  for (let i = 0; i < 2; i += 1) {
    const px = right ? x - i * 26 : x + i * 26;
    ctx.beginPath();
    ctx.arc(px, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < wins ? color : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = right ? 'right' : 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('ROUND WINS', right ? x - 56 : x + 56, y + 1);
}

function drawMeter(ctx, x, y, w, f, flip = false) {
  ctx.fillStyle = 'rgba(10, 8, 24, 0.7)';
  rr(ctx, x - 2, y - 2, w + 4, 12, 5);
  ctx.fill();
  const fill = (w * f.meter) / 100;
  ctx.fillStyle = f.meter >= 100 ? '#ffe94d' : '#c9a227';
  if (flip) ctx.fillRect(x + w - fill, y, fill, 8);
  else ctx.fillRect(x, y, fill, 8);
  if (f.meter >= 100) {
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillStyle = '#ffe94d';
    ctx.fillText('SPECIAL READY', flip ? x + w : x, y + 26);
  }
}

// ---- screens ---------------------------------------------------------------

function drawBanner(ctx, match) {
  const b = match.banner;
  const p = Math.min(1, b.t / 0.18);
  const scale = 0.7 + 0.3 * p;
  const alpha = b.t > b.dur - 0.3 ? Math.max(0, (b.dur - b.t) / 0.3) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(VIEW_W / 2, 300);
  ctx.scale(scale, scale);
  if (b.big) {
    text(ctx, b.text, 0, 0, 84, '#ffd76a');
    if (b.sub) text(ctx, b.sub, 0, 62, 24, '#ffffff', 700);
  } else {
    text(ctx, b.text, 0, 0, 44, '#ffffff');
  }
  ctx.restore();
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(12, 8, 28, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const bob = Math.sin(match.time * 1.6) * 6;
  ctx.save();
  ctx.translate(VIEW_W / 2, 210 + bob);
  ctx.shadowColor = '#ff5a3c';
  ctx.shadowBlur = 30;
  text(ctx, 'ROOFTOP', 0, 0, 96, '#ffd76a');
  text(ctx, 'RUMBLE', 0, 92, 96, '#ff5a3c');
  ctx.restore();
  text(ctx, 'TWO FIGHTERS · ONE ROOFTOP · BEST OF THREE', VIEW_W / 2, 350, 24, '#ffffff', 700);
  text(ctx, 'Pick your fighter, then settle it with fists — first to 2 rounds wins.', VIEW_W / 2, 384, 18, '#d9d2ea', 600);
  const blink = Math.sin(match.time * 4) > -0.2;
  if (blink) text(ctx, '— PRESS ENTER TO FIGHT —', VIEW_W / 2, 440, 26, '#7ee0ff');
  text(ctx, 'P1 — A/D move · W jump · S block · F punch · G kick · H special (full meter)', VIEW_W / 2, 520, 16, 'rgba(255,255,255,0.75)', 600);
  text(ctx, 'P2 — ←/→ move · ↑ jump · ↓ block · K punch · L kick · ; special (full meter)', VIEW_W / 2, 546, 16, 'rgba(255,255,255,0.75)', 600);
  text(ctx, 'Local versus only — two humans, one keyboard. No network, no accounts, just the fight.', VIEW_W / 2, 586, 14, 'rgba(255,255,255,0.5)', 600);
}

function drawSelect(ctx, match) {
  ctx.fillStyle = 'rgba(12, 8, 28, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'CHOOSE YOUR FIGHTER', VIEW_W / 2, 92, 44, '#ffd76a');
  for (let i = 0; i < 2; i += 1) {
    const def = FIGHTERS[match.selections[i]];
    const cx = i === 0 ? 340 : 940;
    const locked = match.locked[i];
    ctx.fillStyle = locked ? 'rgba(46, 125, 79, 0.85)' : 'rgba(23, 18, 38, 0.88)';
    rr(ctx, cx - 210, 140, 420, 400, 16);
    ctx.fill();
    ctx.strokeStyle = locked ? '#7dff9a' : def.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, i === 0 ? 'PLAYER 1' : 'PLAYER 2', cx, 172, 20, '#ffffff', 800);
    // Big fighter portrait: the same vector body, drawn large.
    ctx.save();
    ctx.translate(cx, 330);
    ctx.scale(1.9, 1.9);
    ctx.scale(i === 0 ? 1 : -1, 1);
    const fake = { state: 'idle', stateT: match.time, walkPhase: match.time * 2, attack: null, victory: false, flash: 0, def };
    drawBody(ctx, fake, def, def.height, def.width, false);
    ctx.restore();
    text(ctx, def.name, cx, 420, 40, def.color);
    text(ctx, def.title, cx, 452, 18, '#ffffff', 700);
    text(ctx, def.blurb, cx, 482, 15, '#d9d2ea', 600);
    statBar(ctx, cx - 170, 505, 'SPEED', def.speed / 330, def.accent);
    statBar(ctx, cx - 170, 524, 'REACH', def.kick.range / 118, def.accent);
    statBar(ctx, cx - 170, 543, 'POWER', def.special.damage / 24, def.accent);
    if (locked) {
      ctx.save();
      ctx.translate(cx, 320);
      ctx.rotate(-0.12);
      ctx.fillStyle = '#7dff9a';
      ctx.font = '800 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(10, 8, 24, 0.9)';
      ctx.lineWidth = 6;
      ctx.strokeText('✓ LOCKED', 0, 0);
      ctx.fillText('✓ LOCKED', 0, 0);
      ctx.restore();
    } else {
      const hint = i === 0 ? 'A / D to pick · F to lock' : '← / → to pick · K to lock';
      const blink = Math.sin(match.time * 5) > -0.3;
      if (blink) text(ctx, hint, cx, 320, 17, '#7ee0ff', 700);
    }
  }
  text(ctx, 'ENTER locks both · ESC back to title', VIEW_W / 2, 580, 16, 'rgba(255,255,255,0.7)', 600);
  text(ctx, 'Ember is fast, Boulder hits like a truck, Volt jumps highest — pick your poison.', VIEW_W / 2, 608, 15, 'rgba(255,255,255,0.5)', 600);
}

function statBar(ctx, x, y, label, frac, color) {
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 62, y - 5, 220, 9);
  ctx.fillStyle = color;
  ctx.fillRect(x + 62, y - 5, 220 * Math.min(1, frac), 9);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(12, 8, 28, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, 330, 64, '#ffffff');
  text(ctx, 'ESC to resume · M to mute', VIEW_W / 2, 396, 20, '#d9d2ea', 600);
}

function drawMatchEnd(ctx, match) {
  const winner = match.wins[0] >= 2 ? 0 : 1;
  const f = match.fighters[winner];
  ctx.fillStyle = 'rgba(12, 8, 28, 0.4)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, `${f.def.name} WINS THE MATCH`, VIEW_W / 2, 200, 64, '#ffd76a');
  text(ctx, winner === 0 ? 'Player 1 takes the rooftop' : 'Player 2 takes the rooftop', VIEW_W / 2, 262, 24, '#ffffff', 700);
  text(ctx, `Rounds  ${match.wins[0]}  —  ${match.wins[1]}`, VIEW_W / 2, 306, 26, '#7ee0ff');
  const blink = Math.sin(match.time * 4) > -0.2;
  if (blink) text(ctx, 'R — REMATCH      ENTER — TITLE', VIEW_W / 2, 380, 22, '#ffffff');
}
