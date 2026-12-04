# sensorlens

An interactive, educational page showing how a lens changes what a camera sensor sees: field of view, pixels on target, depth of field, image-circle coverage, distortion and effective resolution.

Everything is a single static file: `site/index.html`. Open it in a browser; no build step.

## Model

- Geometry (FOV, pixels per metre, depth of field) uses standard thin-lens formulas.
- Sensor size is derived from resolution × pixel pitch.
- Sharpness combines diffraction, a lens-resolution MTF and defocus blur; it is illustrative, not a measurement.
- Generic sensor and lens presets are typical values for each format, not specific products.
- Camera modules (IMX219, IMX708, IMX477, IMX296, OV5647) use published sensor and lens figures; their distortion and image circle are estimates.

## Deployment

Every push to `main` deploys `site/` to GitHub Pages via `.github/workflows/pages.yml`.
In the repository settings, set **Pages → Source** to **GitHub Actions**.
