[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/ssj6go/makefun-best-flight-game-20261126/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/ssj6go/makefun-best-flight-game-20261126/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

# Sky Ring Rally

A 3D flight game built for the [make.fun](https://make.fun/bounty/best-flight-game-20261126-0057) "Make the best flight game" bounty. Fly a red-and-cream bush plane through three golden rings over a sunset alpine valley, then bring her home on the runway — before the fuel runs out.

## How to fly

- **W / S** — throttle up / down
- **↑ / ↓** — pitch up (climb) / down (descend)
- **← / →** or **A / D** — bank and turn
- **Space** — start / restart, **P** — pause

Fly through each glowing ring (+100 points), then land gently on the runway (+250 points plus a fuel bonus). Too slow and the plane sinks; too steep or too fast on touchdown and the valley wins. The chase camera, the HUD (altitude, speed, heading, throttle, fuel) and the ring course are all part of the game.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Open the page in desktop Chrome. No build step, no network request: Three.js is vendored under `game/vendor/`, and every file the game loads lives under `game/`.

## Shots

`shots.json` lists the four staged screenshots in `screenshots/` (title, mid-flight, ring pass, landing), each a real render of the game's own code in a browser.
