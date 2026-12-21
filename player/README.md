# Blipworks player

Plays [Blipworks](https://thepanchuk.com/blipworks/) sounds in your web game – straight from their recipes, without
audio files. It uses the same sound engine as Blipworks, so everything sounds exactly as you made it.

- **Small:** about 12 KB compressed, no dependencies. A sound is about 1 KB.
- **Free for any game:** MIT licence, also for paid and closed-source games.
- **Offline:** no requests except the files you ask it to load.
- **Fast:** every sound is computed once while loading. After that, playing costs almost nothing.

Play the example: open `example/index.html` with a double click.

## Quick start

1. In Blipworks choose **File → Use in a web game…** and save your sounds as `sounds.json`.
2. Copy `blipworks-player.js` and `sounds.json` into your game.
3. Load and play:

```html
<script src="blipworks-player.js"></script>
<script>
  const sfx = new Blipworks.BlipPlayer();
  sfx.load('sounds.json');

  // later, in your game:
  sfx.play('Coin');
</script>
```

The name in `play()` is the name the sound has in Blipworks.

With a bundler (Vite, webpack …) or `<script type="module">`:

```js
import { BlipPlayer } from './blipworks-player.module.js';
```

Types for TypeScript are in `blipworks-player.module.d.ts`, next to the module.

`load('sounds.json')` needs a web server, as every `fetch` does. Any development server will do. Without one, put the
sounds into a script like the example does and call `load(SOUNDS)`.

## Loading

```js
await sfx.load('sounds.json');                                  // a sound pack from Blipworks
await sfx.load({ coin: 'sfx/coin.blip', hit: hitRecipe });      // single recipes under your own names

await sfx.load('sounds.json', {
  variations: { Coin: 5, Step: 4 },                             // or one number for all sounds
  spread: 'subtle',                                             // or 'clear'
  onProgress: (done, total) => (bar.value = done / total),
});
```

**Variations** are slightly different versions of the same sound, made while loading. `play()` picks one at random and
never the same one twice in a row. This is great for coins, footsteps and shots. The maximum is 20.

Most sounds take a few milliseconds to compute. Long realistic ones (rain, explosions) take longer, so load them behind
your loading screen. A finished sound needs about 170 KB of memory per second.

## Playing

```js
sfx.play('Coin');
sfx.play('Coin', { volume: 0.5, rate: 1.2, pan: -0.5 });

const engine = sfx.play('Engine', { loop: true });
engine.setRate(1.5, 0.1);     // faster and higher, within 0.1 seconds
engine.setVolume(0.3);
engine.setPan(0.8);
engine.stop(0.4);             // fade out in 0.4 seconds
await engine.ended;
```

| Option | Meaning | Default |
|---|---|---|
| `volume` | 1 = 100 % | 1 |
| `rate` | Speed and pitch, 2 = one octave up | 1 |
| `pan` | −1 = left, 1 = right | 0 |
| `loop` | Repeat until stopped | as set in Blipworks (*Seamless loop*) |

Sounds made with *Seamless loop* repeat without a gap.

## The whole player

| | |
|---|---|
| `new BlipPlayer({ context, output, volume, maxVoices })` | All options are optional. `context` and `output` connect the player to the audio setup your game already has. `maxVoices` (32) limits how many sounds play at once; the oldest one gives way, loops last. |
| `sfx.volume`, `sfx.muted` | Overall volume and mute switch |
| `sfx.names`, `sfx.has(name)` | What is loaded |
| `sfx.stopAll(fade)` | Stop everything |
| `sfx.unlock()` | See below |
| `sfx.dispose()` | Stop everything and free the memory |

## Good to know

- **No sound before the first click.** Browsers block audio until the player clicks, taps or presses a key. Blipworks
  unlocks it by itself at the first input. Short sounds from before are dropped, loops start then.
- **Unknown names** stay silent and log a warning, so a typo doesn't stop your game.
- **Own recordings** used in a sound are included in `sounds.json`. That makes the file bigger.
- **Pausing:** `sfx.context.suspend()` and `sfx.context.resume()` pause and continue all sounds.

## Licence

MIT (see `LICENSE.txt`): use the player in any game, free or paid, open or closed source. Keep the licence notice
with it – the line at the top of `blipworks-player.js` is enough. The sounds you make with Blipworks are yours anyway.
