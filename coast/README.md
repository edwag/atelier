# Coastal town painting: handoff

This is a one-off picture made with the method from
[atelier](https://github.com/edwag/atelier) (at commit `6aa5ce25ec48ed15266daa85838f5bf9b701f2a0`).
The picture is drawn entirely in code: canvas JavaScript, with no image models, loaded images,
fonts or libraries. It has nothing to do with the rest of this repository; it lives here only to
hand it on.

- `BRIEF.md`: the owner's brief (feeling, medium, menu, leave-out, traps).
- `paint/PACKET.md`: the packet the latest painter worked from. It holds the light brief, lessons from
  earlier attempts, and notes on its reading shelf.
- `paint/hands/`: reading copied from atelier's `hands/` (MIT licence, "Atelier (anotherpanacea)").
  It is reading only, never imported or ported.
- `paint/index.html`: the current picture (v4), one self-contained page with its own seeded RNG. It
  is the source of truth. `engine.js`, `motif.js`, `paint.js`, `paint2.js` and `main.js` are the
  painter's working parts. `build.py.txt` is how it inlined them. The parts may not match
  `index.html` exactly, so check before you rebuild from them.
- `paint/picture-v4.jpg`: a preview of v4. The full picture is the PNG that the page renders.
- `history/`: the earlier attempts v1 to v3 and v4's brush test page.

## Render and check

From an atelier checkout at the commit above, with Node, Playwright and Chromium available:

```bash
PYTHONPATH=/path/to/atelier python -m atelier.method.canvas render /abs/path/paint/index.html --out /abs/path/paint/picture.png
```

```bash
PYTHONPATH=/path/to/atelier python -m atelier.method.canvas check /abs/path/paint/index.html --output /abs/path/paint/picture.png
```

The `check` command scans for network, image, font and library loads, then requires a fresh render
to match the picture pixel for pixel. A page that samples its own canvas buffer can trip a false
flag; if so, rerun and compare the pixels by hand.

## Where it stands

v4's brush engine is good. Single strokes on the test page read as loaded oil: tapered entry,
bristle lanes, paint running out into dry-brush, knife and dab shapes. The picture doesn't use it
well:

- At picture scale the strokes are small and densely layered. Ridges and dry-brush break-up get
  buried, and most surfaces read as smooth gouache.
- The town was built as a ray-cast 3D box model and painted wall by wall. It reads as cream boxes
  scrubbed vertically, with dark dots for windows and no dazzle. That is the "3D model under a paint
  filter" lesson in the packet again.
- The sea fills about 55% of the frame as a uniform field of blue blobs. The middle distance is
  empty and the composition is weak.
- The foreground rock reads as cork tiles. The turquoise shallows are a smear. The mole reads as a
  brown plank.
- The sky is the one passage that works.

Owner notes from earlier rounds that still hold:

- Strokes need real geometric variety, like Sorolla's *The Little Sailing Boat*: width and load
  that change, curves, lifts, flicks and dry drags, not rectangles.
- The sun on the water must not be hundreds of fine sparkles.
- The town must be a real dense village, not scattered cubes. Its scale must be consistent.
- The look is near impressionism but much sharper than Monet. The colour is bold, with the colour
  confidence of Hockney.
- The picture should be warm, fresh and alive, not crowded, and a touch wistful.
