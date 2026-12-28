# Asteroid Miner

A dependency-free browser game prototype built with HTML Canvas and JavaScript.

## Run

Open `index.html` in a modern browser, or serve the directory locally:

```powershell
py -m http.server 8000
```

Then visit `http://localhost:8000`.

## Test

Run the dependency-free state tests with Node.js:

```powershell
node tests/game.test.js
```

## Controls

- **WASD** or **Arrow keys**: move
- **Shift**: boost
- **Space**: mine a nearby asteroid
- **P**: pause or resume
- **R**: restart

The ship regenerates fuel while idle. Mining takes one second per ore unit;
destroyed asteroids award bonus score and are replaced.

## Level progression

The mission has three sectors. Mine the displayed ore objective to clear a
sector, then continue with your score, hull, and fuel carried forward.
