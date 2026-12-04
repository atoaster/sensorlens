# sensorlens

An interactive, educational page showing how a lens changes what a camera sensor sees: field of view, pixels on target, depth of field, image-circle coverage, distortion and effective resolution.

The page is a handful of static files in `site/`. Open `site/index.html` in a browser; no build step.

- `index.html`: markup
- `style.css`: styles
- `model.js`: data and optics; touches nothing on the page, so it also loads outside a browser
- `views.js`: canvas drawing
- `app.js`: controls, readouts and wiring

The scripts are plain (not modules) and load in that order, so the page still works from disk.

## Model

- Geometry (FOV, pixels per metre, depth of field) uses standard thin-lens formulas.
- Sensor size is derived from resolution × pixel pitch.
- Sharpness combines diffraction, a lens-resolution MTF and defocus blur; it is illustrative, not a measurement.
- Generic sensor and lens presets are typical values for each format, not specific products.
- Camera modules (IMX219, IMX708, IMX477, IMX296, OV5647) use published sensor and lens figures; their distortion and image circle are estimates.

## Deployment

Every push to `main` deploys `site/` to GitHub Pages via `.github/workflows/pages.yml`.
In the repository settings, set **Pages → Source** to **GitHub Actions**.
