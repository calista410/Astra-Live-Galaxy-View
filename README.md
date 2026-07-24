# Live Galaxy View

A web page that shows the real night sky from wherever you are, live. Allow
location access, then drag to look around; click any star or planet to see
what it is.

No build step, no dependencies -- just HTML, CSS, and JavaScript (ES modules).

## Running it

Browsers restrict geolocation to "secure contexts," and opening the file
directly (`file://`) doesn't always qualify. The reliable way to run this is
over `localhost`:

1. In VS Code, install the **Live Server** extension.
2. Right-click `index.html` → **Open with Live Server**.

Or from a terminal, in this folder:

```bash
python3 -m http.server 8000
```

then open http://localhost:8000.

## How it's built

- `js/astro.js` -- self-contained astronomy math: Julian date, sidereal time,
  equatorial-to-horizontal coordinate conversion, and low-precision Keplerian
  orbital elements for the Sun, Moon, and five naked-eye planets. No external
  astronomy library or API -- this is the part of the proposal about "figuring
  out the math," done from first principles so it's inspectable.
- `js/stars-data.js` -- ~80 bright, named stars with real J2000 RA/Dec,
  magnitude, distance, and a short fact each.
- `js/sky.js` -- projects sky coordinates onto a virtual camera (pinhole
  projection), so dragging feels like panning a lens across the sky.
- `js/geolocation.js` -- wraps `navigator.geolocation`, falling back to New
  York City if access is denied so the page still shows *a* sky.
- `js/main.js` -- wires it all together: the render loop, drag/click
  interaction, scroll-to-zoom, and the info panel.

## Where this stands against the original plan

Implemented: research/pick an approach (done from-scratch instead of a
library), geolocation + time, single-star sanity check (Polaris should sit
near your latitude in altitude, due north), full sky render, drag-to-look,
clickable star info, and a dark celestial style.

Still yours to do (per the proposal's own task 8):
- **Verify accuracy**: open it from a couple of real locations/times and
  compare against a stargazing app (e.g. Stellarium or Sky Guide). The
  Keplerian formulas here are "low precision" (~1° for planets) -- good
  enough to feel real, not survey-grade.
- **Deploy it**: any static host works since there's no build step --
  GitHub Pages, Netlify, or Vercel (drag-and-drop the folder).
- **Reflect**: what surprised you about the coordinate math, what you'd
  swap for a real ephemeris library if you did this again, etc.

## Ideas if you want to keep going

- Swap the hand-rolled orbital math for a proper library (e.g.
  `astronomy-engine`) for higher precision and easy addition of eclipses/rise-
  set times.
- Add a time-scrub control to fast-forward/rewind and watch the sky move.
- Add constellation lines by grouping stars and drawing connecting segments.
