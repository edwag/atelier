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
- `paint/index.html` is the complete source for v7. The separate JavaScript files and
  `build.py.txt` belong to an earlier version. Rebuilding from them would overwrite v7.
- [Full-size PNG](paint/picture-v7.png) and [JPG preview](paint/picture-v7.jpg).
- Earlier versions include [v6](paint/picture-v6.jpg), [v5](paint/picture-v5.jpg) and [v4](paint/picture-v4.jpg).
- `history/`: the earlier attempts v1 to v3 and v4's brush test page.

## Render and check

From this checkout, with Node, Playwright and Chromium available:

```bash
PYTHONPATH=/path/to/atelier python -m atelier.method.canvas render /abs/path/paint/index.html --out /abs/path/paint/picture-v7.png
```

```bash
PYTHONPATH=/path/to/atelier python -m atelier.method.canvas check /abs/path/paint/index.html --output /abs/path/paint/picture-v7.png
```

The `check` command scans for network, image, font and library loads, then requires a fresh render
to match the picture pixel for pixel. A page that samples its own canvas buffer can trip a false
flag; if so, rerun and compare the pixels by hand.

## Where it stands

v7 keeps the composition of [v6](paint/picture-v6.jpg). The water is quieter around the
mooring line. Thinner strokes let the deeper blue show through, so the broken white and
orange reflection under the hull stands out. The brightest crest sits just to the right
of the boat. The little skiffs still sit in bands of reflected colour under the quay.

In the upper lanes some windows catch warm light from the opposite wall. Others lose an
edge in the blue shade. A shutter swings out over a sill and a cloth hangs over the middle
balcony rail. The strongest darks still frame the whitewashed house and the belfry.

The distant ridge carries less paint. The lavender slope fades into a few thin strokes of
haze where it meets the water. At full size a few pointed marks still repeat in the lower
right, and the upper windows retain a fairly regular spacing.

Owner notes from earlier rounds that still hold:

- Strokes need real geometric variety, like Sorolla's *The Little Sailing Boat*: width and load
  that change, curves, lifts, flicks and dry drags, not rectangles.
- The sun on the water must not be hundreds of fine sparkles.
- The town must be a real dense village, not scattered cubes. Its scale must be consistent.
- The look is near impressionism but much sharper than Monet. The colour is bold, with the colour
  confidence of Hockney.
- The picture should be warm, fresh and alive, not crowded, and a touch wistful.
