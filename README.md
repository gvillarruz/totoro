# Summer on the Wind

A short, illustrated side-scrolling walk through a Japanese summer. Play as the younger sister in yellow and follow your big sister and a moon-marked forest spirit to a flying moth bus.

![The path outside Sunflower Cottage](art/home.webp)

## Play

Download and extract the repository, then open `index.html` in a modern browser. The artwork and original instrumental score are bundled locally. No server, account or network connection is required. Select **Begin walk** to start the music. Landscape mode shows more of the scenery on a phone.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Walk | A / D or ← / → | Left or right button |
| Jump | Tap Space, W or ↑ | Tap the umbrella |
| Bounce higher | Hold jump through successive landings | Hold the umbrella |
| Pause | Escape | Pause button |
| Mute | Speaker button | Speaker button |

Walk left from the opening scene to explore the cottage. Go right through the rice fields and Cedar Falls to Lantern Lake. Jump and land near the bus stop or wait there for a few seconds. Walk right to the boarding steps, then explore the passenger cabin on the way to the Sky Garden.

Each of the seven scenes has three golden moths. Collecting them is optional. Backtrack to look for missed ones, or use the pause menu to return to the cottage. The collection lasts until you reload the page.

## Development

The Canvas 2D renderer uses illustrated WebP backgrounds and sprite atlases. The characters and scenery are original AI-generated artwork. The 112-second original score loops under Web Audio rain, splashes, steps and bells. Gameplay runs at a fixed maximum physics step of 1/120 second.

Run `node export.cjs` to produce a single offline HTML file. To run the Chromium smoke tests from the project root, use Node.js with Playwright and Chromium installed.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/walk.cjs
```

Set `CHROME_BIN` to use an existing Chromium executable. The test accepts a path to the exported HTML as its first argument.
