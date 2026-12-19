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
- `paint/index.html` is the complete source for v6. The separate JavaScript files and
  `build.py.txt` belong to an earlier version. Rebuilding from them would overwrite v6.
- [Full-size PNG](paint/picture-v6.png) and [JPG preview](paint/picture-v6.jpg).
- Earlier versions include [v5](paint/picture-v5.jpg) and [v4](paint/picture-v4.jpg).
- `history/`: the earlier attempts v1 to v3 and v4's brush test page.

## Render and check

From this checkout, with Node, Playwright and Chromium available:

```bash
PYTHONPATH=/path/to/atelier python -m atelier.method.canvas render /abs/path/paint/index.html --out /abs/path/paint/picture-v6.png
```

```bash
PYTHONPATH=/path/to/atelier python -m atelier.method.canvas check /abs/path/paint/index.html --output /abs/path/paint/picture-v6.png
```

The `check` command scans for network, image, font and library loads, then requires a fresh render
to match the picture pixel for pixel. A page that samples its own canvas buffer can trip a false
flag; if so, rerun and compare the pixels by hand.

## Where it stands

v6 keeps v5’s view across the bay. The mast still clears the headland, the little boats
sit in the shelter of the quay and the flowers catch the light beside the green door.
The sky and distant coast use the same crossed strokes and haze.

Look at the roof above the balcony. The brush rolls from a thin edge onto its belly and
back again. The dark under the eaves turns up the gable, and shorter strokes follow the
pitch of the tiles. Farther up the slope, olive shadows cross the terraces. On the quay,
cooler walls frame a few strokes of brilliant white around the shutters.

The near rocks share a bedding plane. Cracks cross the layers and turn down into shadow,
with short broken touches where the edges have chipped. The brush still leaves raised
ridges that catch light from the upper right. In the shallows the strokes change direction
where the water meets the ledge.

At full size some of the shadows on the rocks still look too smooth. The uphill roofs
have a similar colour and rhythm, and the joins between terraces are loose in places.

Owner notes from earlier rounds that still hold:

- Strokes need real geometric variety, like Sorolla's *The Little Sailing Boat*: width and load
  that change, curves, lifts, flicks and dry drags, not rectangles.
- The sun on the water must not be hundreds of fine sparkles.
- The town must be a real dense village, not scattered cubes. Its scale must be consistent.
- The look is near impressionism but much sharper than Monet. The colour is bold, with the colour
  confidence of Hockney.
- The picture should be warm, fresh and alive, not crowded, and a touch wistful.
