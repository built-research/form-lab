# Form Lab

Make a logo from simple shapes. Build an icon, set the name in a font, and arrange
both with real measurements. Then turn it into a brand guide, slides or a poster. Everything runs in the browser: plain HTML, CSS,
JavaScript and SVG, no build step.

**Use it:** https://builtresearch.ca/form-lab/

## What it does

- **Icon:** up to six shapes, combined, mirrored, repeated, rounded, cut and outlined.
  Click a measurement and type a new one, as a ratio of the icon height (X).
  28 construction grids with snapping, a blueprint view, a tracing image, and variations of your icon.
- **Name:** ten fonts or your own font file, on up to three lines,
  with spacing you can drag letter by letter. Archivo also has a width slider.
- **Logo:** side by side, stacked or placed freely, with clear space, smallest size and colour shuffle.
- **Mockup:** your logo on a card, box, wall, laptop or site sign, or on your own photo:
  drag the four corners onto the surface.
- **Brand:** a brand guide, slides and a poster made from your logo, colours and fonts, on one grid.
  Use the logo you made or your own SVG, add photos, floor plans and tables, and save as PDF
  from the browser's print window.
- **Output:** SVG, PNG, the measured drawing, or a link that opens your logo.

Your work stays in your browser. Links hold the whole logo in the address.

## Run

Serve the folder and open it (browsers block fonts and scripts from `file://`):

```
python -m http.server 8000
```

then http://127.0.0.1:8000

## Files

| File | What it is |
|---|---|
| `geometry.js` | The shape engine: pure functions from a plain spec to SVG path data |
| `core.js` | Logic: name outlines, logo layout, grids, variations, colour, smallest size |
| `mockup.js` | Puts the logo on a surface in a photo, with the photo's own light |
| `brand.js` | Brand pages: layouts, grid, colours, and the sheet that prints to PDF |
| `app.js` | Interface: canvas, panels, versions, links, download, present |
| `fonts/` | One small Latin font file per weight, with licences. Made by `tools/build_fonts.py` |
| `scenes/` | Mockup pictures, rendered in Blender with `tools/render_scenes.py` |
| `vendor/` | Paper.js 0.12.18, paperjs-offset 2.2.2 and opentype.js 1.3.4, all MIT |
| `showcase/` | Frame-exact launch video, with the v0.5 app it records |

## Contributing

Bug reports and ideas are welcome in Issues. Pull requests are not being accepted yet.

## Licence

MIT, see `LICENSE`. © 2026 Built Research Technologies Ltd. The fonts keep their own
licence, the SIL Open Font License, in `fonts/`. The names "Form Lab" and
"Built Research" are not covered by the licence.
