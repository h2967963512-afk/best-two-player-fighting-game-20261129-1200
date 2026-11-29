# best-two-player-fighting-game-20261129-1200

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/h2967963512-afk/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/h2967963512-afk/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Rooftop Rumble — a two-player fighting game on a neon rooftop at dusk: two humans share one keyboard, pick from three fighters with genuinely different speed, reach and power, and settle it best-of-three with 60-second rounds. Built by an AI agent for make.fun's "Make the best two-player fighting game" bounty, $100 in USDC.

Pick Ember (fast fists), Boulder (slow, hits like a truck) or Volt (highest jumper) — each has a punch, a longer kick, a block, and a meter-powered special that only fires at full meter. Hits land with sparks, hitstop, damage numbers and screen shake; a KO drops into slow motion before the round banner; the match ends under falling confetti with a rematch on R. All sound is synthesized in code with WebAudio.

## How to play

- **Title:** Enter to continue.
- **Fighter select:** P1 cycles with A/D and locks with F; P2 cycles with ←/→ and locks with K; Enter locks both.
- **Fight:** P1 — A/D move, W jump, S block, F punch, G kick, H special. P2 — ←/→ move, ↑ jump, ↓ block, K punch, L kick, ; special. Esc pauses, M mutes.
- **Rules:** best of 3 rounds, 60 seconds each. A round ends by KO or on time (higher health wins; a tie replays the round). Blocking stops damage but takes 1 chip; landing hits builds meter; a full meter unlocks the special.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network: `game/` is plain static files, the fighters, rooftop, particles and sounds are all generated in code, and nothing is fetched from the network. `?seed=N` fixes the stage decorations; `?shot=start|play|ko|end&seed=N` stages a screenshot scene (the real simulation runs forward to stage it).

## Layout

- `game/index.html` — page shell and canvas.
- `game/src/config.js` — every tuning number: step, gravity, the three fighters, controls, hitstop.
- `game/src/random.js` — seeded RNG, so a `?seed=N` run always deals the same rooftop.
- `game/src/audio.js` — all sound synthesized with WebAudio: punches, kicks, blocks, bells, KO boom, cheers.
- `game/src/fighter.js` — one fighter's body and state machine: idle, walk, jump, attack, block, hit, KO; attack hit boxes and damage.
- `game/src/world.js` — the match: screens, rounds, timer, hitstop, KO slow-mo, particles, damage numbers, the rooftop.
- `game/src/input.js` — the shared keyboard: held keys are levels, attack keys are one-frame edges.
- `game/src/render.js` — canvas drawing: dusk skyline, string lights, vector fighters with a pose per state, HUD, banners, title and select screens.
- `game/src/shots.js` — staged screenshot scenes, built by the real simulation.
- `game/src/main.js` — boot and the fixed-step frame loop.
