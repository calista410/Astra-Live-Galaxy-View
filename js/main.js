import { STARS } from "./stars-data.js";
import { equatorialToHorizontal, bodyEquatorial, PLANET_NAMES } from "./astro.js";
import { project, magToRadius, magToAlpha, drawHorizonAndCompass } from "./sky.js";
import { getLocation } from "./geolocation.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const infoPanel = document.getElementById("info-panel");
const infoName = document.getElementById("info-name");
const infoDetail = document.getElementById("info-detail");
const infoFact = document.getElementById("info-fact");
const infoClose = document.getElementById("info-close");
const statusBadge = document.getElementById("status");
const locBanner = document.getElementById("loc-banner");
const retryLocationBtn = document.getElementById("retry-location");
const loadingOverlay = document.getElementById("loading");

const PLANET_STYLE = {
  sun: { color: "#ffd98a", label: "The Sun", glow: 26 },
  moon: { color: "#e8ecf5", label: "The Moon", glow: 14 },
  mercury: { color: "#c9c2b4", label: "Mercury", glow: 6 },
  venus: { color: "#f5eccb", label: "Venus", glow: 9 },
  mars: { color: "#e08a5c", label: "Mars", glow: 7 },
  jupiter: { color: "#e3c99b", label: "Jupiter", glow: 8 },
  saturn: { color: "#e8dcb0", label: "Saturn", glow: 7 },
};

const camera = { az: 0, alt: 20, fov: 90 };
let location = null;
let renderables = []; // { kind, name, az, alt, mag, extra }
let lastAstroUpdate = 0;
let dragging = false;
let dragMoved = false;
let lastPointer = { x: 0, y: 0 };

function resizeCanvas() {
  canvas.width = window.innerWidth * window.devicePixelRatio;
  canvas.height = window.innerHeight * window.devicePixelRatio;
  canvas.style.width = window.innerWidth + "px";
  canvas.style.height = window.innerHeight + "px";
  ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function updateAstronomy(now) {
  if (!location) return;
  const list = [];

  for (const star of STARS) {
    const { alt, az } = equatorialToHorizontal(star.ra, star.dec, now, location.lat, location.lon);
    if (alt < -2) continue;
    list.push({ kind: "star", name: star.name, az, alt, mag: star.mag, extra: star });
  }

  const sunEq = bodyEquatorial("sun", now);
  const sunHz = equatorialToHorizontal(sunEq.ra, sunEq.dec, now, location.lat, location.lon);
  list.push({ kind: "sun", name: "Sun", az: sunHz.az, alt: sunHz.alt, mag: -26.7, extra: sunEq });

  const moonEq = bodyEquatorial("moon", now);
  const moonHz = equatorialToHorizontal(moonEq.ra, moonEq.dec, now, location.lat, location.lon);
  // Rough phase from Sun/Moon angular separation (elongation).
  const cosElong =
    Math.sin(moonEq.dec * Math.PI / 180) * Math.sin(sunEq.dec * Math.PI / 180) +
    Math.cos(moonEq.dec * Math.PI / 180) * Math.cos(sunEq.dec * Math.PI / 180) *
      Math.cos((moonEq.ra - sunEq.ra) * 15 * Math.PI / 180);
  const illumination = (1 - Math.cos(Math.acos(Math.max(-1, Math.min(1, cosElong))))) / 2;
  list.push({ kind: "moon", name: "Moon", az: moonHz.az, alt: moonHz.alt, mag: -12.6, extra: { ...moonEq, illumination } });

  for (const name of PLANET_NAMES) {
    const eq = bodyEquatorial(name, now);
    const hz = equatorialToHorizontal(eq.ra, eq.dec, now, location.lat, location.lon);
    if (hz.alt < -2) continue;
    list.push({ kind: name, name: PLANET_STYLE[name].label, az: hz.az, alt: hz.alt, mag: -1, extra: eq });
  }

  renderables = list;
}

function drawBackground() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#02030a");
  g.addColorStop(0.55, "#050916");
  g.addColorStop(1, "#0d1526");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function drawFrame(now) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  drawBackground();

  if (!location) return;

  drawHorizonAndCompass(ctx, camera, w, h);

  const t = now / 1000;
  for (const obj of renderables) {
    const p = project(obj.az, obj.alt, camera, w, h);
    if (!p) continue;
    if (p.x < -40 || p.x > w + 40 || p.y < -40 || p.y > h + 40) continue;

    obj._screen = p; // cache for hit testing

    if (obj.kind === "star") {
      const twinkle = 0.85 + 0.15 * Math.sin(t * 1.6 + obj.az * 0.3);
      ctx.globalAlpha = magToAlpha(obj.mag) * twinkle * (obj.alt < 0 ? 0.3 : 1);
      ctx.fillStyle = "#eef2ff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, magToRadius(obj.mag), 0, Math.PI * 2);
      ctx.fill();
    } else {
      const style = PLANET_STYLE[obj.kind];
      const radius = obj.kind === "sun" ? 14 : obj.kind === "moon" ? 11 : 3.2;
      ctx.globalAlpha = obj.alt < 0 ? 0.25 : 1;

      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius + style.glow);
      glow.addColorStop(0, style.color + "aa");
      glow.addColorStop(1, style.color + "00");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius + style.glow, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = style.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function loop(now) {
  if (now - lastAstroUpdate > 1000) {
    lastAstroUpdate = now;
    updateAstronomy(new Date());
  }
  drawFrame(now);
  requestAnimationFrame(loop);
}

function updateStatusBadge() {
  if (!location) return;
  const now = new Date();
  const latLabel = `${Math.abs(location.lat).toFixed(2)}°${location.lat >= 0 ? "N" : "S"}`;
  const lonLabel = `${Math.abs(location.lon).toFixed(2)}°${location.lon >= 0 ? "E" : "W"}`;
  statusBadge.textContent = `${now.toLocaleTimeString()} · ${latLabel}, ${lonLabel}`;
}
setInterval(updateStatusBadge, 1000);

// --- Drag to look around ---
function pointerDown(x, y) {
  dragging = true;
  dragMoved = false;
  lastPointer = { x, y };
}
function pointerMove(x, y) {
  if (!dragging) return;
  const dx = x - lastPointer.x;
  const dy = y - lastPointer.y;
  if (Math.abs(dx) + Math.abs(dy) > 3) dragMoved = true;
  const degPerPixelX = camera.fov / window.innerWidth;
  const degPerPixelY = camera.fov / window.innerWidth; // keep 1:1 aspect feel
  camera.az = (camera.az - dx * degPerPixelX + 360) % 360;
  camera.alt = Math.max(-25, Math.min(89, camera.alt + dy * degPerPixelY));
  lastPointer = { x, y };
}
function pointerUp(x, y) {
  dragging = false;
  if (!dragMoved) handleClick(x, y);
}

canvas.addEventListener("mousedown", (e) => pointerDown(e.clientX, e.clientY));
window.addEventListener("mousemove", (e) => pointerMove(e.clientX, e.clientY));
window.addEventListener("mouseup", (e) => pointerUp(e.clientX, e.clientY));

canvas.addEventListener("touchstart", (e) => {
  const t = e.touches[0];
  pointerDown(t.clientX, t.clientY);
}, { passive: true });
canvas.addEventListener("touchmove", (e) => {
  const t = e.touches[0];
  pointerMove(t.clientX, t.clientY);
}, { passive: true });
canvas.addEventListener("touchend", (e) => {
  pointerUp(lastPointer.x, lastPointer.y);
}, { passive: true });

// Basic scroll-to-zoom (adjusts field of view).
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  camera.fov = Math.max(30, Math.min(120, camera.fov + e.deltaY * 0.05));
}, { passive: false });

function handleClick(x, y) {
  let closest = null;
  let closestDist = 22; // pixel hit-test radius
  for (const obj of renderables) {
    if (!obj._screen) continue;
    const dx = obj._screen.x - x;
    const dy = obj._screen.y - y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < closestDist) {
      closestDist = dist;
      closest = obj;
    }
  }
  if (closest) showInfo(closest);
}

function showInfo(obj) {
  infoName.textContent = obj.name;
  if (obj.kind === "star") {
    infoDetail.textContent = `Magnitude ${obj.mag.toFixed(2)} · ${obj.extra.dist.toLocaleString()} light-years away`;
    infoFact.textContent = obj.extra.fact;
  } else if (obj.kind === "sun") {
    const km = (obj.extra.distanceAu * 149597870.7).toLocaleString(undefined, { maximumFractionDigits: 0 });
    infoDetail.textContent = `${km} km away right now`;
    infoFact.textContent = "The star at the center of our solar system, 4.6 billion years old.";
  } else if (obj.kind === "moon") {
    const km = (obj.extra.distanceAu * 149597870.7).toLocaleString(undefined, { maximumFractionDigits: 0 });
    const pct = Math.round(obj.extra.illumination * 100);
    infoDetail.textContent = `${km} km away · ${pct}% illuminated`;
    infoFact.textContent = "Earth's only natural satellite, always showing the same face to us.";
  } else {
    const km = (obj.extra.distanceAu * 149597870.7).toLocaleString(undefined, { maximumFractionDigits: 0 });
    infoDetail.textContent = `${km} km away right now`;
    infoFact.textContent = "A planet in our solar system, currently visible above your horizon.";
  }
  infoPanel.classList.add("visible");
}
infoClose.addEventListener("click", () => infoPanel.classList.remove("visible"));

async function init() {
  location = await getLocation();
  loadingOverlay.classList.add("hidden");
  if (location.denied) {
    locBanner.classList.add("visible");
    locBanner.querySelector(".loc-text").textContent =
      `Location access unavailable -- showing the sky from ${location.label}.`;
  }
  updateAstronomy(new Date());
  updateStatusBadge();
  requestAnimationFrame(loop);
}

retryLocationBtn.addEventListener("click", async () => {
  location = await getLocation();
  if (!location.denied) locBanner.classList.remove("visible");
});

init();
