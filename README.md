# 豆包大飞行 · Doubao Sky Dash

A self-contained browser flight game. You pilot 豆包 — a chubby yellow buddy
wearing a thick gold chain, laughing his way across the sky — dodging storm
clouds, shooting down angry birds and rival planes, and scooping up coins.
The longer you survive, the faster and meaner it gets.

No build step, no dependencies, no external assets: everything (art, sound,
logic) lives in one `index.html`.

## How to run

Open `index.html` in any modern browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Controls

| Input | Action |
| --- | --- |
| Arrow keys / WASD | Move |
| Space (hold) | Shoot |
| Mouse / touch drag (hold) | Fly toward pointer + auto-fire |
| P or Esc | Pause / resume |
| M | Mute / unmute sound |
| Enter | Start / restart |

## Features

- Canvas-drawn 豆包 pilot (gold chain, aviator cap, fluttering scarf) in a
  propeller plane, with tilt, exhaust puffs and a laughing bob
- Three enemy types: unshootable storm clouds with lightning, sine-wave
  angry birds, and rival planes that home in and shoot back
- Coin rows (straight and arcing) with magnet pickup, combo scoring
- 3 lives, invulnerability blink after a hit, screen shake, hit flash,
  particles and floating score popups
- Ramping difficulty: spawn rate, enemy speed/homing and world scroll all
  increase the longer you survive; the sky slowly warms toward dusk
- Parallax mountains, drifting clouds, grinning sun, runway dashes
- WebAudio sound effects synthesized in code (shoot / coin / explosion /
  hurt / 豆包's laugh), mutable with M
- HUD with score, coins, best score (localStorage), lives, timer and
  difficulty multiplier; menu, pause and game-over overlays in Chinese
- Responsive 16:9 stage with devicePixelRatio-aware rendering; works with
  keyboard, mouse and touch

## License

MIT — see [LICENSE](LICENSE).
