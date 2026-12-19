/**
 * Build-time generators for the night-ride scenery. Each returns an SVG data
 * URI used as a repeating CSS background, so the city costs no JS and no
 * extra requests. A seeded PRNG keeps the skyline identical across builds.
 */

function prng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const uri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

/** Mid-distance blocks with lit windows. Tile: 1600 × 420. */
export function buildingsTile(seed = 7): string {
  const r = prng(seed);
  const W = 1600;
  const H = 420;
  let x = 0;
  let out = "";
  const bodies = ["#10182d", "#131c34", "#0e1529", "#16203b"];
  while (x < W) {
    const w = Math.round(70 + r() * 120);
    const h = Math.round(150 + r() * 250);
    const y = H - h;
    const fill = bodies[Math.floor(r() * bodies.length)];
    out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
    if (r() > 0.7) out += `<rect x="${x + w / 2 - 1}" y="${y - 24}" width="2" height="24" fill="${fill}"/><circle cx="${x + w / 2}" cy="${y - 26}" r="2.5" fill="#ff4d4d"/>`;
    const cols = Math.max(2, Math.floor((w - 16) / 16));
    const rows = Math.floor((h - 24) / 22);
    for (let c = 0; c < cols; c++) {
      for (let k = 0; k < rows; k++) {
        const roll = r();
        if (roll < 0.55) continue;
        const color = roll > 0.93 ? "#9cc9ff" : "#ffd58a";
        const op = (0.25 + r() * 0.6).toFixed(2);
        out += `<rect x="${x + 10 + c * 16}" y="${y + 14 + k * 22}" width="8" height="11" fill="${color}" opacity="${op}"/>`;
      }
    }
    x += w + Math.round(r() * 14);
  }
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${out}</svg>`);
}

/** Far skyline: tall towers, barely lit. Tile: 1600 × 360. */
export function skylineTile(seed = 21): string {
  const r = prng(seed);
  const W = 1600;
  const H = 360;
  let x = 0;
  let out = "";
  while (x < W) {
    const w = Math.round(40 + r() * 90);
    const h = Math.round(120 + r() * 230);
    const y = H - h;
    out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#0b1225"/>`;
    if (r() > 0.5) out += `<rect x="${x + 4}" y="${y}" width="${w - 8}" height="3" fill="#1d2b52"/>`;
    for (let k = 0; k < 6; k++) {
      if (r() > 0.6) out += `<rect x="${x + 6 + r() * (w - 14)}" y="${y + 10 + r() * (h - 20)}" width="4" height="5" fill="#ffd58a" opacity="0.35"/>`;
    }
    x += w + Math.round(r() * 30);
  }
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${out}</svg>`);
}

/** Street lamp with a sodium glow. Tile: 640 × 420, lamp at the left. */
export function lampTile(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
    <defs>
      <radialGradient id="g" cx="0.5" cy="0" r="1">
        <stop offset="0" stop-color="#ffc65c" stop-opacity="0.35"/>
        <stop offset="1" stop-color="#ffc65c" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <polygon points="118,64 40,420 230,420" fill="url(#g)"/>
    <rect x="36" y="40" width="7" height="380" fill="#1c2438"/>
    <path d="M40 44 C40 24 70 22 110 52" stroke="#1c2438" stroke-width="6" fill="none"/>
    <rect x="100" y="50" width="34" height="10" rx="4" fill="#2a3450"/>
    <rect x="104" y="58" width="26" height="5" rx="2" fill="#ffe3a3"/>
  </svg>`;
  return uri(svg);
}

/** Scattered stars. Tile: 900 × 400. */
export function starsTile(seed = 3): string {
  const r = prng(seed);
  let out = "";
  for (let i = 0; i < 70; i++) {
    out += `<circle cx="${(r() * 900).toFixed(1)}" cy="${(r() * 400).toFixed(1)}" r="${(0.4 + r() * 1.1).toFixed(2)}" fill="#e6eaf2" opacity="${(0.2 + r() * 0.6).toFixed(2)}"/>`;
  }
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="400" viewBox="0 0 900 400">${out}</svg>`);
}
