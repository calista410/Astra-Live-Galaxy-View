// Self-contained astronomy math: no CDN/library dependency, so the page works
// straight from disk. Formulas are the classic "low precision" Keplerian
// method (Paul Schlyter / Astronomical Almanac approximations) -- accurate to
// roughly an arcminute for the Sun/Moon and about a degree for the planets,
// which is plenty for a naked-eye sky view.

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

function sinD(deg) { return Math.sin(deg * DEG); }
function cosD(deg) { return Math.cos(deg * DEG); }
function tanD(deg) { return Math.tan(deg * DEG); }
function atan2D(y, x) { return Math.atan2(y, x) * RAD; }
function asinD(x) { return Math.asin(x) * RAD; }
function norm360(deg) { return ((deg % 360) + 360) % 360; }

// Days since J2000.0 epoch (2000-01-01 12:00 UTC), fractional.
function daysSinceJ2000(date) {
  return (date.getTime() - Date.UTC(2000, 0, 1, 12, 0, 0)) / 86400000;
}

// Greenwich Mean Sidereal Time, in degrees.
function gmst(d) {
  return norm360(280.46061837 + 360.98564736629 * d);
}

// Local Sidereal Time, in degrees. Longitude is east-positive.
function lst(d, lonDeg) {
  return norm360(gmst(d) + lonDeg);
}

// Convert equatorial (RA hours, Dec degrees) + observer (lat/lon degrees) +
// time to horizontal coordinates (altitude, azimuth in degrees).
// Azimuth is measured from North, increasing through East (compass convention).
export function equatorialToHorizontal(raHours, decDeg, date, latDeg, lonDeg) {
  const d = daysSinceJ2000(date);
  const raDeg = raHours * 15;
  let H = lst(d, lonDeg) - raDeg; // hour angle
  H = norm360(H);

  const sinAlt = sinD(decDeg) * sinD(latDeg) + cosD(decDeg) * cosD(latDeg) * cosD(H);
  const alt = asinD(Math.max(-1, Math.min(1, sinAlt)));

  const cosAz = (sinD(decDeg) - sinD(alt) * sinD(latDeg)) / (cosD(alt) * cosD(latDeg));
  let az = Math.acos(Math.max(-1, Math.min(1, cosAz))) * RAD;
  if (sinD(H) > 0) az = 360 - az;

  return { alt, az };
}

// Kepler's equation solved by iteration (a few passes is plenty at this precision).
function solveKepler(mDeg, e) {
  let E = mDeg + (e * RAD) * sinD(mDeg) * (1 + e * cosD(mDeg));
  for (let i = 0; i < 4; i++) {
    const dM = mDeg - (E - (e * RAD) * sinD(E));
    const dE = dM / (1 - e * cosD(E));
    E += dE;
  }
  return E;
}

// Orbital elements at J2000 with per-day rates, from the classic low-precision
// planetary position formulae. N=ascending node, i=inclination, w=arg of
// perihelion, a=semi-major axis (AU), e=eccentricity, M=mean anomaly.
const ELEMENTS = {
  mercury: { N: [48.3313, 3.24587e-5], i: [7.0047, 5.00e-8], w: [29.1241, 1.01444e-5], a: 0.387098, e: [0.205635, 5.59e-10], M: [168.6562, 4.0923344368] },
  venus: { N: [76.6799, 2.46590e-5], i: [3.3946, 2.75e-8], w: [54.8910, 1.38374e-5], a: 0.723330, e: [0.006773, -1.302e-9], M: [48.0052, 1.6021302244] },
  sun: { N: [0, 0], i: [0, 0], w: [282.9404, 4.70935e-5], a: 1.000000, e: [0.016709, -1.151e-9], M: [356.0470, 0.9856002585] },
  mars: { N: [49.5574, 2.11081e-5], i: [1.8497, -1.78e-8], w: [286.5016, 2.92961e-5], a: 1.523688, e: [0.093405, 2.516e-9], M: [18.6021, 0.5240207766] },
  jupiter: { N: [100.4542, 2.76854e-5], i: [1.3030, -1.557e-7], w: [273.8777, 1.64505e-5], a: 5.20256, e: [0.048498, 4.469e-9], M: [19.8950, 0.0830853001] },
  saturn: { N: [113.6634, 2.38980e-5], i: [2.4886, -1.081e-7], w: [339.3939, 2.97661e-5], a: 9.55475, e: [0.055546, -9.499e-9], M: [316.9670, 0.0334442282] },
};

// Moon's geocentric orbital elements (distance in Earth radii).
const MOON = { N: [125.1228, -0.0529538083], i: [5.1454, 0], w: [318.0634, 0.1643573223], a: 60.2666, e: [0.054900, 0], M: [115.3654, 13.0649929509] };

function rate(pair, d) { return pair[0] + pair[1] * d; }

// Solve one body's position in heliocentric (or geocentric, for the Moon)
// ecliptic rectangular coordinates.
function bodyPosition(elements, d) {
  const N = norm360(rate(elements.N, d));
  const i = rate(elements.i, d);
  const w = norm360(rate(elements.w, d));
  const a = elements.a;
  const e = rate(elements.e, d);
  const M = norm360(rate(elements.M, d));

  const E = solveKepler(M, e);
  const xv = a * (cosD(E) - e);
  const yv = a * (Math.sqrt(1 - e * e) * sinD(E));
  const v = atan2D(yv, xv);
  const r = Math.sqrt(xv * xv + yv * yv);

  const vw = v + w;
  const x = r * (cosD(N) * cosD(vw) - sinD(N) * sinD(vw) * cosD(i));
  const y = r * (sinD(N) * cosD(vw) + cosD(N) * sinD(vw) * cosD(i));
  const z = r * (sinD(vw) * sinD(i));
  return { x, y, z, r };
}

function eclipticToEquatorial(x, y, z, obliquityDeg) {
  const xeq = x;
  const yeq = y * cosD(obliquityDeg) - z * sinD(obliquityDeg);
  const zeq = y * sinD(obliquityDeg) + z * cosD(obliquityDeg);
  const ra = norm360(atan2D(yeq, xeq)) / 15; // hours
  const dec = atan2D(zeq, Math.sqrt(xeq * xeq + yeq * yeq));
  return { ra, dec };
}

// Returns { ra (hours), dec (deg), distanceAu } for Sun/Moon/planets at `date`.
export function bodyEquatorial(name, date) {
  const d = daysSinceJ2000(date);
  const obliquity = 23.4393 - 3.563e-7 * d;

  if (name === "moon") {
    const pos = bodyPosition(MOON, d);
    const eq = eclipticToEquatorial(pos.x, pos.y, pos.z, obliquity);
    return { ra: eq.ra, dec: eq.dec, distanceAu: pos.r * 4.2635e-5 }; // Earth radii -> AU
  }

  const sun = bodyPosition(ELEMENTS.sun, d); // Sun's geocentric ecliptic position
  if (name === "sun") {
    const eq = eclipticToEquatorial(sun.x, sun.y, sun.z, obliquity);
    return { ra: eq.ra, dec: eq.dec, distanceAu: sun.r };
  }

  const helio = bodyPosition(ELEMENTS[name], d);
  // Geocentric = heliocentric planet position minus heliocentric Sun-as-seen-from-Earth
  // (the Sun's own element set is parameterized so `sun` above IS the Sun's
  // geocentric position already, per the classic trick in this method).
  const gx = helio.x - sun.x;
  const gy = helio.y - sun.y;
  const gz = helio.z - sun.z;
  const eq = eclipticToEquatorial(gx, gy, gz, obliquity);
  const distanceAu = Math.sqrt(gx * gx + gy * gy + gz * gz);
  return { ra: eq.ra, dec: eq.dec, distanceAu };
}

export const PLANET_NAMES = ["mercury", "venus", "mars", "jupiter", "saturn"];
