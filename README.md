# Form Lab

A parametric playground for geometric icons. Up to six layered shapes are combined
with boolean operations, then shaped by symmetry, corner rounding, contour lines and
cuts. Everything runs in the browser: plain HTML, CSS, JavaScript and SVG, no build step.

**Use it:** https://builtresearch.ca/form-lab/

## Run

Serve the folder and open `index.html` (browsers block the scripts from `file://`):

```
python -m http.server 8000
```

then http://127.0.0.1:8000

## Files

| File | What it is |
|---|---|
| `geometry.js` | The engine: pure functions from a plain spec to SVG path data (layers → symmetry → round → contour → cut) |
| `app.js` | Interface: controls, construction drawing, recipe, previews, dragging, undo, export, shareable links |
| `present.js` | Presentation mode, build animation, cycling between forms |
| `showcase/showcase.html` | Frame-exact showcase video; `renderAt(t)` drives the real app and engine for recording |
| `og.jpg` | Social card image for link previews |
| `vendor/` | Paper.js 0.12.18 and paperjs-offset 2.2.2, both MIT (licences alongside) |

## Rendering the showcase video

Open `showcase/showcase.html?record=1` at exactly 1080 × 1350, call `SHOWCASE.renderAt(i / 30)`
for each frame and screenshot it, then encode:

```
ffmpeg -framerate 30 -i f%04d.jpg -c:v libx264 -crf 17 -pix_fmt yuv420p -movflags +faststart out.mp4
```

## Contributing

Bug reports and ideas are welcome in Issues. Pull requests are not being accepted yet.

## Licence

MIT, see `LICENSE`. © 2026 Built Research Technologies Ltd. The names "Form Lab" and
"Built Research" are not covered by the licence.
