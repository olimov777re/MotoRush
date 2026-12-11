# Moto Rush

A canvas motorcycle racer in plain HTML, CSS and JavaScript, with an online
leaderboard on Netlify.

## Play locally
Open `index.html`. The game works; scores stay on the device.

To run the online leaderboard locally: `npm install` then `npm run dev`.

## Deploy to Netlify
The leaderboard needs the function in `netlify/functions` to be built, so use
Git or the Netlify CLI.

**CLI:** `npm install`, then `npm run deploy` (it asks you to log in and pick a site).

**Git:** push this folder to a repository, then in Netlify choose
*Add new project → Import an existing project*. `netlify.toml` already holds
the settings. No environment variables or database setup are needed.

## Controls
W accelerate · S brake (can stop) · A / D steer · Left Shift nitro · Esc or P pause
(arrow keys also work; touch buttons appear on phones and tablets)

## Rules
- Overtake: +10. Side gap under 0.9 m: +50 more. Under 0.35 m: +100 more instead.
- 15 overtakes fill the nitro meter (5 s, up to 300 km/h).
- **One life.** Driving into the front of any collision ends the run.
- A side hit costs 25% bike condition, being rear-ended 12%, hitting a person 5%.
  At 0% the bike is wrecked.
- City only: running a red light or hitting a pedestrian starts a police chase.
  Ramming a police car (anywhere) does too.
- Escape: stay 80 m ahead for 3 seconds (+250).

## Online scores
`GET /api/scores` returns the top results; `POST /api/scores` saves one.
Data is stored in Netlify Blobs (store `motorush`): `board`, `players/<name>`,
`runs/<id>`. Failed uploads are queued on the device and retried.

The server rejects impossible results and limits request rate, but a score is
still reported by the player's browser, so determined cheating is possible.

## Code map
| File | Contents |
|------|----------|
| `script.js` | config, sound, input, player, traffic, renderer, HUD, game rules |
| `js/crash.js` | collision types and the wipe-out |
| `js/city.js` | traffic lights and pedestrians |
| `js/police.js` | pursuit |
| `js/effects.js` | particles, speed lines, camera |
| `js/api.js` | online leaderboard client |
| `netlify/` | serverless function and database logic |
| `tests/` | `npm test` |

Fonts: Orbitron and Rajdhani, SIL Open Font License (see `assets/fonts`).
