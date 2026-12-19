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
- `paint/index.html` is the complete source for v5. The separate JavaScript files and
  `build.py.txt` belong to an earlier version. Rebuilding from them would overwrite v5.
- [Full-size PNG](paint/picture-v5.png) and [JPG preview](paint/picture-v5.jpg).
- `paint/picture-v4.jpg` is the previous version.
- `history/`: the earlier attempts v1 to v3 and v4's brush test page.

## Render and check

From this checkout, with Node, Playwright and Chromium available:

```bash
PYTHONPATH=/path/to/atelier python -m atelier.method.canvas render /abs/path/paint/index.html --out /abs/path/paint/picture-v5.png
```

```bash
PYTHONPATH=/path/to/atelier python -m atelier.method.canvas check /abs/path/paint/index.html --output /abs/path/paint/picture-v5.png
```

The `check` command scans for network, image, font and library loads, then requires a fresh render
to match the picture pixel for pixel. A page that samples its own canvas buffer can trip a false
flag; if so, rerun and compare the pixels by hand.

## Where it stands

v5 puts the village across a sheltered strip of water. The boat sits just clear of the
headland, with a gap of open blue between its mast and the land. At thumbnail size the eye
can move from the near ledge to the hull and back to the brightest wall above the quay.

The village is drawn by hand in the picture plane. Long strokes of blue-violet join the
shadows across several buildings. The shutters, roof edges and harbour arches set the scale.
The sky keeps v4’s crossed strokes and warm haze.

The loaded brush now leaves thicker ropes of paint under clumps of bristles. The knife
pushes a bead to one side. Low light from the upper right catches those ridges and they
cast short shadows. Look at the limestone, the hull and the plaster around the green door
at full resolution.

The distant hills still carry rather heavy paint for their distance. Some roof lines and
window pairs repeat too regularly, and the long stroke of glare to the right of the boat
has a square end that draws attention to itself.

Owner notes from earlier rounds that still hold:

- Strokes need real geometric variety, like Sorolla's *The Little Sailing Boat*: width and load
  that change, curves, lifts, flicks and dry drags, not rectangles.
- The sun on the water must not be hundreds of fine sparkles.
- The town must be a real dense village, not scattered cubes. Its scale must be consistent.
- The look is near impressionism but much sharper than Monet. The colour is bold, with the colour
  confidence of Hockney.
- The picture should be warm, fresh and alive, not crowded, and a touch wistful.
