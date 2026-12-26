# Summer on the Wind · 3D

A third-person exploration game for a WebGL 2 browser. Open **index.html** in the extracted repository. The game runs offline with no server or installation. Select **Begin walk** to start the original score.

| Action | Desktop | Touch |
| --- | --- | --- |
| Walk in any direction | WASD or arrows | Left stick |
| Orbit the camera | Drag | Swipe the scene |
| Zoom | Scroll | — |
| Jump | Space | Umbrella button |
| Bounce higher | Hold Space | Hold the umbrella button |
| Pause or return home | Escape, then choose an option | Pause button |

The cottage on the left has an open doorway and a furnished tatami room. Follow the path northeast from the cottage to Lantern Lake. Jump in the rain or wait at the stop, then walk through the centre doorway of the moth bus. Walk back into the cabin to return from the Sky Garden.

Follow the river upstream from the red bridge to Cedar Falls. Cross the bridge to find the shrine. You can leave the paths and wander the valley. The outer hills and the edge of the Sky Garden bound the playable area. The outlying houses and observatory are exterior landmarks. Collecting the 21 golden moths is optional. The collection persists until reload.

## Project files

- `world.js` builds the terrain, vegetation, lighting, water and buildings.
- `cast.js` defines the original characters, cel shading, joint poses and facial animation.
- `transit.js` handles the moth bus and the flight to and from the garden.
- `game.js` handles walking, collisions, the camera, weather, sound and input.
- `art/` contains embedded WebP texture atlases for file-based WebGL. The foliage uses angled texture planes on 3D trees and bushes. The painted sky surrounds the 3D terrain.
- `vendor/` contains a bundled subset of Three.js r170 and its MIT license.

The texture art and original 112-second instrumental score were generated for this project. The character meshes are built in code.

## Export and verify

Create a standalone HTML file with Node.js. The export has no runtime network dependencies.

```sh
node export.cjs
```

For the browser checks, install Playwright in the working directory and use its Chromium or point CHROME_BIN at your own executable.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/walk.cjs
node tests/walk.cjs Summer-on-the-Wind-3D.html
```

The tests step movement and physics deterministically between rendered frames. They cover walking into the cottage, wall collision, camera orbit, bounce progression, a round trip on the moth bus, the bridge, pickup clearance, pause, audio and touch jumping.
