// Canvas rendering: a simple pinhole-camera projection of the sky dome.
// The viewer has an azimuth/altitude "look direction" (changed by dragging)
// and a fixed field of view; stars and planets are projected onto that
// virtual camera plane, like looking through a wide lens.

const DEG = Math.PI / 180;

function toUnitVector(azDeg, altDeg) {
  const az = azDeg * DEG;
  const alt = altDeg * DEG;
  return {
    x: Math.cos(alt) * Math.sin(az), // east
    y: Math.cos(alt) * Math.cos(az), // north
    z: Math.sin(alt), // up
  };
}

// Projects a sky direction into screen space for the given camera.
// Returns null if the point is behind the camera.
export function project(azDeg, altDeg, camera, width, height) {
  const { x, y, z } = toUnitVector(azDeg, altDeg);
  const camAz = camera.az * DEG;
  const camAlt = camera.alt * DEG;

  // Rotate world so the camera's look direction becomes the forward axis.
  const x1 = x * Math.cos(camAz) - y * Math.sin(camAz);
  const y1 = x * Math.sin(camAz) + y * Math.cos(camAz);
  const z1 = z;

  const y2 = y1 * Math.cos(camAlt) + z1 * Math.sin(camAlt);
  const z2 = -y1 * Math.sin(camAlt) + z1 * Math.cos(camAlt);
  const x2 = x1;

  if (y2 <= 0.01) return null; // behind the camera

  const focal = (width / 2) / Math.tan((camera.fov * DEG) / 2);
  const sx = width / 2 + (x2 / y2) * focal;
  const sy = height / 2 - (z2 / y2) * focal;
  return { x: sx, y: sy, depth: y2 };
}

export function magToRadius(mag) {
  return Math.max(0.5, 3.2 - mag * 0.55);
}

export function magToAlpha(mag) {
  return Math.max(0.25, Math.min(1, 1.1 - mag * 0.14));
}

export function drawHorizonAndCompass(ctx, camera, width, height) {
  ctx.save();
  ctx.font = "13px 'Cinzel', serif";
  ctx.fillStyle = "rgba(180, 200, 255, 0.55)";
  ctx.textAlign = "center";
  const dirs = [["N", 0], ["NE", 45], ["E", 90], ["SE", 135], ["S", 180], ["SW", 225], ["W", 270], ["NW", 315]];
  for (const [label, az] of dirs) {
    const p = project(az, 0, camera, width, height);
    if (p && p.x > -30 && p.x < width + 30) {
      ctx.fillText(label, p.x, height - 14);
      ctx.beginPath();
      ctx.strokeStyle = "rgba(180, 200, 255, 0.25)";
      ctx.moveTo(p.x, height - 28);
      ctx.lineTo(p.x, height);
      ctx.stroke();
    }
  }
  ctx.restore();
}
