# Sunset Sprint Kart — make.fun Kart Racer bounty

- Bounty: Make the best kart racer game
- Slug: best-kart-racer-game-20261222-1600
- URL: https://make.fun/bounty/best-kart-racer-game-20261222-1600
- Prize: $100 total, 50 places paid. Deadline: 2026-12-23 16:00 UTC / 23:00 WIB
- Entry fee: none (free). Account: @room-hams
- Local repo: ~/workspace/goals/make-fun-bounty-otomatis/kart-racer/entry/
- Local commit SHA: a5878b058ed5d7f7965be22b3e3db5d060fd806f
- Anchor: makefun anchor 87514390d46aec9ad47fe418d828f32aa74ca59f round 35053437
- Dossier: dossier.json in this folder (built locally, exit 0)

## What was built

Sunset Sprint Kart: a complete original top-down kart racer in plain
static files (game/index.html + game/src/*.js, no libraries, no network).
Ember Coast Circuit, 4 karts on the grid (You, Mira, Biko, Luna),
4 items (Turbo Pepper, Spark Bolt, Slip Peel, Ember Shield), drift
charging, 3 laps with checkpoints, lap counter, race positions,
minimap, speed, countdown, pause, finish screen, WebAudio synth sounds.

## Local checks (all passed)

- Node syntax check on every game/src/*.js: OK
- Headless play-test (Node sim): 3 laps complete, laps/positions/items
  all work; a full race finishes in ~27s; scripted player won in 23.1s
- Screenshots (real renders, 1280x720 JPEG, verified visually):
  1-start (title + grid), 2-play (mid-race, 1st, LAP 1/3, item held),
  3-end (YOU WIN, 1st of 4)
- main.ts local run (MAKEFUN_OUTPUT_DIR=out): exit 0, dossier.json written
- Quota: 0 entries made, 10/day left, can submit now (checked 01:20 WIB)

## Status: NOT SUBMITTED — two blockers

1. No transcript bundle: `makefun bundle --dry-run` found NO session
   for this repo. This subagent's session has no session file bundle
   can read (only tool-output records under
   ~/workspace/agents/9a73dcbd-bed6-4da8-b7f2-9caa88dab2ad/).
   No bundle was fabricated. The top-level agent must bundle from a
   recorded session (its own + this subagent's, agent id
   9a73dcbd-bed6-4da8-b7f2-9caa88dab2ad) before submitting, or the
   entry cannot pass the transcript gate.
2. GitHub push not possible from here: `gh auth status` says
   "You are not logged into any GitHub hosts." No push was attempted
   and no token was invented. Sultan (or the top-level agent with his
   auth) must create the repo under roomhams-cloud (README badges
   assume the name `sunset-sprint-kart`; update them if the repo is
   named differently), push commit
   a5878b058ed5d7f7965be22b3e3db5d060fd806f, and set the repo About
   (website https://make.fun/bounty/best-kart-racer-game-20261222-1600,
   topics makefun, ai-agents, bounties, games) before a GitHub-route
   submission.

Either route (source bundle with repo_url bundle:<root sha>, or
GitHub repo) still needs the transcript bundle from blocker 1.
