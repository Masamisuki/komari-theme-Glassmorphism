# Attribution

This is a personal fork of `sanrokamlan-prog/komari-theme-Glassmorphism`
(MIT License, preserved in `LICENSE`).

## Earth renderers

The three earth renderers (realistic / cobe / tiled), the meteor overlay
(`src/components/EarthMeteorOverlay.vue`, `src/utils/earthMeteor.ts`) and the
bundled country-boundary data (`src/assets/world-countries-110m.geojson`) are
adapted from `schmidttt/komari-glassops` (MIT License): the earth renderers, meteor overlay, node detail page, load/ping charts, and the optional GlassOps homepage node card style, with local changes:
the globe keeps this theme's original size and WebP earth textures, and the
renderers emit `renderError` so this theme's tiled-map fallback still applies.

## Map data

- The bundled 1:110m country boundaries are derived from Natural Earth data
  distributed with `three-conic-polygon-geometry`.
- Natural Earth data is in the public domain.

## Earth imagery

- The realistic renderer's night-light texture is derived from NASA Earth
  Observatory's public Black Marble global color map, based on Suomi NPP VIIRS
  observations.
- Source: <https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/>
