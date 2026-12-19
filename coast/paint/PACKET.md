# Brief

Make one masterpiece in oil, restrained impasto: decided, square-ended loaded-brush strokes that sit up on the surface and catch the light, laid side by side and left unblended; thicker in the lights, thinner in the shade; bold, saturated, clean colour. It must feel very human-made: every mark a mark of a hand
and a material, nothing digital, nothing like an SVG, no glow, no airbrush. Use every pixel.
Choose or invent your own tools, and write them from scratch.

Write one self-contained index.html with a <canvas id="picture" width="2400" height="1600"> and inline JavaScript, no libraries. When it has finished drawing, set window.atelierDone = true. Render it with `python -m atelier.method.canvas render index.html --out picture.png`.
Seed your own random generator so the same file always makes the same picture.

## The feeling

Late morning on a Mediterranean coast. The air is warm and moving; you can smell salt and hot
stone. A town or village of whitewashed walls climbs from the water, and somewhere in it a wall
takes the full sun so brightly it almost hurts to look at. Everything is alive but nothing is
crowded: space between the houses, space in the sky, space on the water. The place is easy and
comfortable, and it would welcome you, but the picture keeps you a little apart from it: across
water, above it, at the edge of it, a vantage that is near enough to feel the heat and far enough
to know you are not in it. A touch wistful, never sad.

The look is close to impressionism in its all-at-once wholeness, one light binding the whole
picture, but far sharper than Monet: shapes are decided, edges of sunlit planes are crisp, a wall
is a wall. Colour is bold and confident in the spirit of Hockney's *Pool with Two Figures* (clear
saturated blues and greens, clean warm accents, strong sunlight) without copying its palette or its
flat acrylic finish. For the light only, think of Sorolla (*Mending the Sail*): how sure strokes
carry sharp, dazzling sun and coloured shade. Take that and nothing else from him: not his
subjects, figures, compositions or palette. This is your own picture, not a pastiche of anyone.

## Things it might hold (a menu: choose, don't list)

- Whitewashed cubic houses stepping up a slope, flat roofs, a few terracotta ones.
- One or more walls in dazzling direct sun: anywhere from a single small facade to half the picture.
- Shadows on white walls gone blue and violet; hard, deep, cool.
- Sea in clear bands of colour, turquoise in the shallows to deep ultramarine.
- A harbour wall, moored boats, a small church or bell tower, a stair between houses.
- Bougainvillea, a fig or olive tree, a stone parapet, a shutter painted a strong colour.
- Laundry, an awning, a cafe table, as small specific things, not a list.
- A vantage of your choosing: from the sea, the shoreline, a hilltop, the sky, from within the
  town, or an impossible one.

## Leave out

Crowds, tourists, faces, readable signs or text, sunsets, postcard-perfect symmetry, lens flare,
and any sense that the picture is an advertisement.

No text, letters or numbers. No faces. Never load an image or a font.
## Lessons from earlier attempts

Two earlier painters worked from this brief. Each lesson names what went wrong; how to avoid it is
your call.

- **The town was a scattering of free-standing cubes on empty ground**, like a video-game town. It
  did not read as a real place.
- **Scale broke the town.** A "hero" house became a slab three times the height of its neighbours,
  and the bell tower was out of scale too.
- **The town looked like a 3D model under a paint filter**: a steep, clean, isometric-feeling view
  with computed geometry.
- **No dazzle.** With nearly every wall near top white, nothing burned. Shade on whitewash was one flat
  saturated lavender, which read as fill colour and as naive folk art.
- **The brushwork read as a Photoshop oil filter**: the same short rectangular dash in every
  surface, an underlayer flecking through as noise, and no real paint.
- **Sun on the water was hundreds of tiny fine sparkles.** It read as fussy and digital, not bold
  paint.
- **The near plane failed.** A foreground parapet was a flat grey band that read as tarmac, and the
  bougainvillea on it was cartoon pink blobs and dangling chains.
- **Strokes read as a pile of little rectangles.** A third painter's marks were stamped
  quadrilaterals, a few slightly curved or cut off, the same in sky, hill, wall and sea. It did not
  look like oil. Real loaded-brush strokes in this tradition vary along their length: width,
  pressure and paint load change, they curve with the form, lift off, break into flicks and dry
  drags over the paint beneath.
- **Foreground water was confetti**: scattered light dashes on a flat blue field, a pattern rather
  than moving water.
- **The town went pastel** (pink, peach, yellow) and even in value, so the whitewash and its dazzle
  were lost.
- **The sky took 40% of the picture** as one saturated field of identical strokes, as heavy as the sea.

## Reading on your shelf

`hands/` in your folder holds notes and code from a workshop's oil-paint models, as `.txt` reading:
`brush/` (a loaded oil brush: paint transfer, pigment mixing, curved stroke planning, knife, glaze,
raking light) and `knife_oil.md`. Read them to learn how paint behaves. Don't paste or port them:
write your own tools in your page.

## A vantage worth considering

From the shoreline or a rock at the water's edge, the near water can be painted at close range
with big, varied, confident strokes, with the town across the water. It's one option among those
in the menu, not a requirement.
