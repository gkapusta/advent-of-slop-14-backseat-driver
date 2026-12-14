# Babcia, w lewo!

Day 14 of [Advent of AI Slop](https://advent-of-slop.quesma.com): "Backseat driver".

**Page:** https://gkapusta.github.io/advent-of-slop-14-backseat-driver/

A kart race in the snow, steered by voice. Babcia drives. You sit in the back seat with a megaphone and tell
her how. The title is Polish for "Babcia, left!".

- **"Left"** and **"right"** move her one lane over. The road has four lanes. She follows the bends herself and
  keeps her foot down.
- **"Fire"** makes her throw a pieróg straight ahead. A kart that is hit spins. A snowman that is hit is gone.
- Snowmen stand in some lanes. Drive into one and you spin.
- Orange arrows on the road give a burst of speed.
- The others throw pierogi too. When one is coming from behind in your lane, Babcia says so.
- A kart in front in your lane blocks you until one of you moves over.

Three laps against five others: Górnik, Słońce, Bóbr, Pelikan and Kot. You start last. Without a word from the
back seat Babcia holds her lane and drives into everything in it.

## Controls

- **Get in**: starts the race and asks for the microphone.
- **English / polski**: the language of the commands. In Polish they are "lewo", "prawo" and "ognia".
- **sound**: off at the start. Kept quiet, because the microphone is listening.

Speech recognition is the browser's own (the Web Speech API). It works in Chrome, Edge and Safari. Chrome sends
the sound to Google's speech service to have it written down. Words arrive about half a second after they are
said, so say them early. What it heard is shown in the corner.

Firefox has no speech recognition: there the arrow keys and space do the same.

## How it works

- The road is a closed curve. A kart is a distance along it and a lane, and the picture is built from that:
  three.js, with everything made of boxes, balls and cones in code.
- The page reads the recogniser's text while the words are still coming, and counts the commands in the part
  that is not final yet, so a word is acted on once, as soon as it shows up. Common mishearings count too
  ("write" for "right", "lift" for "left", "brawo" for "prawo").
- The other drivers change lanes for snowmen and slow karts, and miss some. They ease off a little when far
  ahead of Babcia and hurry when far behind.

## Sources

No external pictures, models, sounds or fonts. [three.js](https://threejs.org) (MIT) draws the scene. The sounds
are oscillators and filtered noise from the Web Audio API.

Kart racing with items is a genre. No track, character, item or name from an existing game is used.

## How it was made

- Model: Claude Fable 5.2.
- Agent: Claude Code.
- Tokens used: not recorded.

The task of the day asked for a racing game controlled entirely by voice, and the request was a kart racer in
3D with voice steering, automatic acceleration and a "fire" command. The agent put the player in the back seat,
wrote the game and tested it in headless Chrome: races driven by a scripted bot with a reaction delay, and the
speech handling with a fake recogniser. It had no microphone, so nobody had spoken a word to the game before it
was published.

## Development

Vite and TypeScript, with three.js.

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build
```

The road and the scenery are in `src/track.ts`, the karts in `src/kart.ts`, the race in `src/race.ts`, the
listening in `src/voice.ts`, the sounds in `src/sound.ts`, the scene, the camera and the words on screen in
`src/main.ts`. Every push to `main` publishes the page on GitHub Pages. Details for agents: [AGENTS.md](AGENTS.md).
