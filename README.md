# Ember Clash

[![Competition](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/laithzz21/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/laithzz21/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

An original two-player arena fighting game that runs entirely from static
files in a desktop browser — no libraries, no network requests, no copied
art or names.

**The duel:** Rook (ember red, left) faces Vale (storm teal, right) in a
torch-lit arena. Best of three rounds, 60 seconds each. Land punches, kicks
and a meter-powered Ember Burst to drain the other fighter's health bar —
or win on time with more health left. A knockout ends the round at once.

**Moves and ranges** (each move has its own reach, speed and damage):

| Move | Reach | Damage | Notes |
| --- | --- | --- | --- |
| Jab (punch) | short | 6 | Fast, safe, builds meter |
| Round kick | medium | 10 | Slower, more damage |
| Ember Burst (special) | long | 16 | Costs 50 meter, fires a flame wave |

Blocking halves incoming damage. Jumping dodges low sweeps of the burst
wave only if timed well — the burst travels along the ground.

**Controls:**

- Player 1 (Rook): `A` / `D` move, `W` jump, `S` block, `F` jab, `G` kick, `H` Ember Burst.
- Player 2 (Vale): `←` / `→` move, `↑` jump, `↓` block, `K` jab, `L` kick, `;` Ember Burst.
- Mouse: click the on-screen buttons under each fighter to jab, kick or burst.
- `Space` / click starts a round, `P` pauses, `R` restarts the match.

**Sound:** all effects are synthesized live with WebAudio (thuds, blocks,
the burst whoosh and the KO bell) — no audio files.

**How to play:** serve `game/` with any static server (for example
`node serve.ts` is not included — use `python3 -m http.server` inside
`game/`) and open `index.html` in desktop Chrome. `?shot=start|play|end`
with `&seed=N` stages a fixed screenshot scene instead of the live game.

**Files:**

- `game/index.html` + `game/src/*.js` — the whole game (canvas, fixed-step
  simulation, rendering, input, sound, screenshot scenes).
- `screenshots/` — three real renders of the game's own code in headless
  Chrome: title, mid-fight, and knockout.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored
  `vendor/makefun-game.ts` library.
