/**
 * What Kejar senja (src/scripts/senja.ts) draws besides the ride's own scene: the finish,
 * a gate by the road with a checkered line across it, and the comic burst of a crash.
 * Drawn like the stops (Stop.astro) and to real size: 40 units = 1 m.
 */
const INK = "#3a2140";
const line = `stroke="${INK}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"`;
const rows = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join(" ");
const f1 = (n: number) => n.toFixed(1);

/** the gate, m; the line runs from its middle over the road */
export const GATE = { w: 7.6, h: 4.7 };

/** a strip of small checks: the dark ones, on what is behind them */
const checks = (x: number, y: number, n: number, s: number) => rows(n, (i) => `M${f1(x + i * s)} ${f1(y + (i % 2) * s)} h${s} v${s} h-${s} Z`);
/** a tall flag on a bent bamboo pole, as they stand along the road for every race and every August */
const umbul = (x: number, c1: string, c2: string) => `
  <path d="M${x} 188 C${x} 120 ${x + 1} 60 ${x + 3} 26 C${x + 4} 12 ${x + 10} 5 ${x + 17} 7" fill="none" stroke-width="5" />
  <path d="M${x} 188 C${x} 120 ${x + 1} 60 ${x + 3} 26 C${x + 4} 12 ${x + 10} 5 ${x + 17} 7" fill="none" stroke="#d8b36a" stroke-width="2.4" />
  <path d="M${x + 4} 22 C${x + 6} 13 ${x + 11} 8 ${x + 17} 8 C${x + 22} 34 ${x + 15} 52 ${x + 20} 76 L${x + 2} 78 C${x + 2} 58 ${x + 2} 40 ${x + 4} 22 Z" fill="${c1}" />
  <path d="M${x + 2} 78 L${x + 20} 76 C${x + 23} 96 ${x + 14} 112 ${x + 2} 128 C${x + 1.4} 110 ${x + 1.6} 94 ${x + 2} 78 Z" fill="${c2}" />`;
/** a tower of the gate, 12 units wide */
const tower = (x: number) => `
  <path d="M${x} 14 h12 V184 h-12 Z" fill="#8d7c93" />
  <path d="M${x + 3} 14 V184 M${x + 9} 14 V184" stroke-width="1" />
  <path d="${rows(9, (i) => `M${x} ${20 + i * 18} L${x + 12} ${29 + i * 18} L${x} ${38 + i * 18}`)}" fill="none" stroke-width="1.2" />
  <path d="M${x - 5} 181 h22 v7 h-22 Z" fill="#5b4a62" />`;
const FLAGS = ["#e2483d", "#fff4e6", "#ffc233", "#fff4e6", "#2f8f7b", "#fff4e6"];
const bunting = rows(18, (i) => {
  const [x, sag] = [54 + i * 11.2, (t: number) => 90 + 11 * Math.sin((Math.PI * (t - 54)) / 201)];
  return `<path d="M${f1(x)} ${f1(sag(x))} L${f1(x + 9)} ${f1(sag(x + 9))} L${f1(x + 4.5)} ${f1(sag(x + 4.5) + 12)} Z" fill="${FLAGS[i % 6]}" stroke-width="1" />`;
});
const bulbs = (f: (x: number) => string) => rows(11, (i) => f(56 + i * 19.2));

export const gate = `<svg viewBox="0 0 304 188" aria-hidden="true">
<g ${line}>${umbul(4, "#ff8a5c", "#fff4e6")}${umbul(278, "#2f8f7b", "#fff4e6")}${tower(38)}${tower(254)}
  <path d="M50 88 ${rows(20, (i) => `L${f1(50 + (i + 1) * 10.2)} ${f1(90 + 11 * Math.sin((Math.PI * (i + 1)) / 20))}`)}" fill="none" stroke-width="1.2" />${bunting}
  <path d="M34 18 h236 v64 h-236 Z" fill="#fff4e6" />
</g>
<path d="${checks(34, 18, 40, 5.9)} ${checks(34, 70.2, 40, 5.9)}" fill="#1a1322" />
<g ${line}><path d="M34 18 h236 v64 h-236 Z M34 29.8 h236 M34 70.2 h236" fill="none" /></g>
<text x="152" y="63.6" text-anchor="middle" textLength="150" lengthAdjust="spacingAndGlyphs" fill="#c8372d" font-family="var(--font-sans)" font-weight="700" font-size="40">FINISH</text>
<g class="gate-off" fill="#d9c7a6" ${line}>${bulbs((x) => `<circle cx="${f1(x)}" cy="14.4" r="3" />`)}</g>
<g class="gate-on">${bulbs((x) => `<circle cx="${f1(x)}" cy="14.4" r="13" fill="url(#glow-warm)" /><circle cx="${f1(x)}" cy="14.4" r="3" fill="#fff2c0" />`)}</g>
</svg>`;

/** The line on the road, in 100 units from the far kerb to the near one: checks that get larger as they
 * come nearer, and lean as the zebra crossing does. Its picture is w units and m metres wide (senja.css);
 * x at a depth: of its left side, and its width. */
export const LINE = { w: 100, m: 3.4, left: (v: number) => 6 + 0.3 * v, width: (v: number) => 46 + 0.12 * v };
const at = (i: number) => 100 * (i / 9) ** 1.16; // depth of a row
const cell = (i: number, j: number) => {
  const [a, b] = [at(i), at(i + 1)];
  const x = (v: number, k: number) => f1(LINE.left(v) + (LINE.width(v) * k) / 4);
  return `M${x(a, j)} ${f1(a)} L${x(a, j + 1)} ${f1(a)} L${x(b, j + 1)} ${f1(b)} L${x(b, j)} ${f1(b)} Z`;
};
const cells = (odd: number) => rows(36, (n) => ((Math.floor(n / 4) + n) % 2 === odd ? cell(Math.floor(n / 4), n % 4) : ""));
export const finishLine = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${cells(0)}" fill="#fff4e6" opacity=".9" /><path d="${cells(1)}" fill="#0d0914" opacity=".85" /></svg>`;

/** The burst of a crash: two jagged stars, one behind the other. Its word goes on top (senja.css). */
const star = (n: number, out: number, inn: number, turn: number) =>
  `M${rows(2 * n, (i) => {
    const a = (Math.PI * i) / n + turn;
    const r = (i % 2 ? inn : out) * (1 + 0.13 * Math.sin(i * 5.3 + turn * 9));
    return `${f1(1.3 * r * Math.cos(a))} ${f1(r * Math.sin(a))}`;
  }).replaceAll(" ", ",").replace(/(-?[\d.]+),(-?[\d.]+),?/g, "$1 $2 L").replace(/ ?L$/, "")} Z`;
export const burst = `<svg viewBox="-150 -110 300 220" aria-hidden="true"><g stroke="${INK}" stroke-width="4" stroke-linejoin="round"><path d="${star(13, 100, 66, 0.2)}" fill="#ff6a3c" /><path d="${star(12, 80, 55, 0.05)}" fill="#ffd34a" /></g></svg>`;
