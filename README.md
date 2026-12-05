# Mango Orchard

A full-body motion game for the TV. A phone watches you through its camera and
tracks your body. You hold an invisible basket with both hands and move,
stretch, squat and kick to catch falling mangoes.

**Play it:** https://vinudb.github.io/mango-orchard/

- **Ripe mango** +10 · **Raw green mango** +5 · **Golden mango** +50
- **Rotten mango**: -15, so don't catch it
- **Bee**: stings your basket and costs a heart (3 hearts per round)
- **Football**: kick it with your foot for +25
- Catch 5 in a row for a combo (x2 up to x5 points)

Your camera video is never shown, stored or uploaded. Body tracking runs
entirely on the phone.

## Try it on the Mac first (webcam)

```bash
cd "/Volumes/Vinay HD Backup/Games/mango-orchard" && python3 -m http.server 8642
```

Then open http://localhost:8642 in Chrome and click **Play with camera**
(or **Try with mouse or touch**). The camera works on `localhost` without https.

## Play on the phone + TV

Phones only allow the camera on **https://** pages.
The game is hosted on GitHub Pages: open **https://vinudb.github.io/mango-orchard/**
on the phone in **Chrome** (Android) or **Safari** (iPhone). Pushing to `main` updates it.

Setup:

1. Cast or screen-mirror the phone to the TV (Chromecast "Cast screen", Smart View, AirPlay…).
2. Turn the phone **sideways (landscape)** so the game fills the TV.
3. Put the phone on a tripod or shelf about **waist height**, **2.5–3 m** away, using the **back camera**.
4. Press **Play with camera**, step back until your character appears, then **raise both hands** to start.

Tips:

- Good lighting in front of you, not a bright window behind you.
- Settings → **Movement needed**: "Small moves" for small rooms, "Big moves" for more exercise.
- Settings → **Difficulty**: "Easy" for little kids.
- If the phone heats up or stutters, keep Tracker on "Fast".
- Screen mirroring adds roughly 0.2 s of delay. Mango Orchard is designed to feel fine with that.

Keyboard (laptop): `Space` start / play again, `Esc` menu, `M` music on/off, `C` camera corner view on/off.

While playing, a small camera view sits in the bottom-right corner with a status light: green = in view, orange = move to the middle / step back, red = can't see you. Click it (or press `C`) to hide the video and keep only the status light.

## Files

- `index.html`, `style.css`: screens and layout
- `js/main.js`: game loop, rules, character, HUD
- `js/art.js`: all painted artwork (cached once, so drawing is smooth)
- `js/pose.js`: camera + MediaPipe body tracking with jitter smoothing
- `js/audio.js`: synthesised music and sound effects (no audio files)
