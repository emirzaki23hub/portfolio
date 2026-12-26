/**
 * Who is on the road in Jakarta: the traffic of the far lane, generic and
 * unbranded. Each is drawn once and is never on the road twice at a time
 * (src/scripts/traffic.ts, which loads this file once the page has settled). They are
 * also the jam of Kejar senja (src/scripts/senja.ts).
 *
 * Drawn to real size, so they match the scooter: 40 units = 1 m, every picture is
 * 100 units (2.5 m) tall with the road at y = 96, and ride.css gives them all the
 * same height. Everyone drives to the right.
 */
const INK = "#3a2140"; // a deep plum line, not black
const SKIN = "#c98d64";
const HAIR = "#1d1813";
const GLASS = "#1b2638";
const JEANS = "#2d4170";

const tire = (cx: number, r: number) =>
  `<circle cx="${cx}" cy="${96 - r}" r="${r}" fill="#16181f"/>` +
  `<circle cx="${cx}" cy="${96 - r}" r="${(r * 0.55).toFixed(1)}" fill="#b9c0cc" stroke-width="1.4"/>` +
  `<circle cx="${cx}" cy="${96 - r}" r="${(r * 0.2).toFixed(1)}" fill="#eef1f6" stroke-width="1.2"/>`;
/** the dark opening over a wheel of a car */
const arch = (cx: number, r: number, y: number) => `<path d="M${cx - r} ${y} A${r} ${r} 0 0 1 ${cx + r} ${y} Z" fill="${INK}"/>`;
const bicycle = (cx: number, r: number) =>
  `<circle cx="${cx}" cy="${96 - r}" r="${r - 0.8}" fill="none" stroke-width="2.6"/>` +
  `<path d="${[0, 30, 60, 90, 120, 150].map((a) => { const x = Math.cos((a * Math.PI) / 180) * (r - 2), y = Math.sin((a * Math.PI) / 180) * (r - 2); return `M${(cx - x).toFixed(1)} ${(96 - r - y).toFixed(1)} L${(cx + x).toFixed(1)} ${(96 - r + y).toFixed(1)}`; }).join(" ")}" stroke="#b9c0cc" stroke-width="0.6"/>` +
  `<circle cx="${cx}" cy="${96 - r}" r="1.8" fill="#dfe4ec" stroke-width="1"/>`;
/** someone inside, by the window: shoulders down to the sill, head, hair */
const sitter = (x: number, y: number, sill: number, shirt: string, r = 4.6) =>
  `<path d="M${x - r - 2.6} ${sill} C${x - r - 2.6} ${y + r + 0.6} ${x - 2} ${y + r - 0.6} ${x} ${y + r - 0.6} C${x + 2} ${y + r - 0.6} ${x + r + 2.6} ${y + r + 0.6} ${x + r + 2.6} ${sill} Z" fill="${shirt}" stroke-width="1.2"/>` +
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${SKIN}" stroke-width="1.2"/><path d="M${x - r} ${y - 0.4} C${x - r + 0.2} ${y - r - 1.8} ${x + r - 0.4} ${y - r - 1.8} ${x + r} ${y - 1.4} L${x + 0.6} ${y - 1.8} Z" fill="${HAIR}" stroke-width="1.2"/>`;
/** the same in a headscarf */
const hijab = (x: number, y: number, sill: number, c: string, r = 4.4) =>
  `<path d="M${x - r - 2.4} ${sill} C${x - r - 2.2} ${y - r - 3.6} ${x + r + 1.6} ${y - r - 3.6} ${x + r + 1.8} ${sill} Z" fill="${c}" stroke-width="1.2"/><circle cx="${x + 0.9}" cy="${y + 0.2}" r="${r - 1.1}" fill="${SKIN}" stroke-width="1"/>`;

export type VehicleKind = "bajaj" | "angkot" | "mpv" | "taxi" | "hatch" | "pickup" | "ojol" | "courier" | "family" | "kopi";

export interface Drawing {
  /** the width of its picture, in units */
  w: number;
  /** where its rear and its front bumper are, in units */
  body: [number, number];
  /** two wheels: rides on the near side of the lane, and slips past the cars in a jam */
  bike?: boolean;
  /** only out in a jam, selling to those who are stuck in it */
  jam?: boolean;
  /** a car's tail lamp, which lights up when it brakes: x and y */
  tail?: [number, number];
  svg: string;
}

const line = `stroke="${INK}" stroke-width="1.43" stroke-linejoin="round" stroke-linecap="round"`;
/** a headlight, on at dusk */
const glow = (x: number, y: number, r = 8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffe7a8" fill-opacity=".2"/><circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="#fff2c0" fill-opacity=".3"/>`;
const shadow = (cx: number, rx: number, ry = 3.2) => `<ellipse cx="${cx}" cy="96" rx="${rx}" ry="${ry}" fill="#000" opacity=".35"/>`;

export const vehicles: Record<VehicleKind, Drawing> = {
  /* 2.6 x 1.7 m: a blue gas bajaj, open sides, people inside */
  bajaj: {
    w: 122,
    body: [7, 116],
    tail: [8.5, 69],
    svg: `<ellipse cx="61" cy="96" rx="54" ry="3" fill="#000" opacity=".35"/>
<g ${line}>
  ${tire(26, 9.5)}${tire(103, 9.5)}
  <path d="M12 36 L98 36 L98 58 L12 58 Z" fill="#141a2b"/>
  <path d="M76 58 C76 50 80 46 86 46 C92 46 94 50 94 58 Z" fill="#e7e4dc"/>
  <circle cx="86" cy="41" r="4.6" fill="${SKIN}"/>
  <path d="M81.6 40 C82 35 90 35 90.6 39 L86 38.6 Z" fill="#1d1813"/>
  <path d="M89 50 L100 47" stroke="${SKIN}" stroke-width="3"/>
  <path d="M28 58 C28 49 33 45 40 45 C47 45 51 49 51 58 Z" fill="#7a3fa0"/>
  <path d="M34.6 44 C34 35 46 35 45.4 44 C44 47 36 47 34.6 44 Z" fill="#e8b5c6"/>
  <circle cx="40" cy="41" r="3.6" fill="${SKIN}" stroke-width="1.4"/>
  <path d="M60 58 C60 50 63 46 68 46 C73 46 75 50 75 58 Z" fill="#3a6fb0"/>
  <circle cx="67.5" cy="41.5" r="4.4" fill="${SKIN}"/>
  <path d="M63 40 C63.5 36 71 36 72 40 Z" fill="#1d1813"/>
  <path d="M8 86 L8 60 C8 56 10 55 14 55 L94 55 L97 46 L103 34 L109 34 C113 44 116 58 116 70 L114 86 Z" fill="#2f6fd6"/>
  <path d="M8 76 L114 76 L114 86 L8 86 Z" fill="#1f56b4" stroke="none"/>
  <path d="M8 86 L8 60 C8 56 10 55 14 55 L94 55 L97 46 L103 34 L109 34 C113 44 116 58 116 70 L114 86 Z" fill="none"/>
  <path d="M100 38 L108 38 L111 50 L98 52 Z" fill="#a9dcec" fill-opacity=".55"/>
  <path d="M10 64 L112 64" stroke="#f5f4ef" stroke-width="2.6"/>
  <path d="M8 36 C8 30 12 27 20 27 L100 27 C106 27 109 30 110 34 L8 36 Z" fill="#2457b0"/>
  <path d="M14 29 L100 29" stroke="#6f9ce6" stroke-width="1.6"/>
  <path d="M11 36 L11 56 M57 36 L57 56 M97 36 L97 47" stroke-width="2.6"/>
  <path d="M93 88 C95 79 111 79 114 88 Z" fill="#2f6fd6"/>
  <path d="M110 52 L116 54 L116 60 L111 59 Z" fill="#fff2c0"/>
  <path d="M7 66 L10 66 L10 72 L7 72 Z" fill="#ff4438"/>
  <path d="M109 34 L113 28"/>
  <ellipse cx="113.5" cy="27" rx="2.6" ry="1.8" fill="#dfe4ec"/>
</g>
<text x="30" y="74" fill="#f5f4ef" font-size="7" font-family="var(--font-mono)" font-weight="700" letter-spacing=".1em">BBG</text>
${glow(114.5, 56, 6.5)}`,
  },
  /* 4.2 x 2 m: a light-blue angkot, its door open and a passenger in it */
  angkot: {
    w: 184,
    body: [4, 179],
    tail: [6.5, 65],
    svg: `<ellipse cx="92" cy="96" rx="86" ry="3.4" fill="#000" opacity=".35"/>
<g ${line}>
  <path d="M8 84 L8 22 C8 17 11 14 16 14 L146 14 C152 14 156 17 159 22 L172 46 C175 51 176 55 176 61 L176 84 Z" fill="#8fd0ee"/>
  <path d="M8 70 L176 70 L176 84 L8 84 Z" fill="#5fa9cf" stroke="none"/>
  <path d="M14 17.5 L146 17.5" stroke="#c9eefb" stroke-width="2"/>
  <path d="M8.6 58 L175.4 58" stroke="#f08a2c" stroke-width="4.4" stroke-linecap="butt"/>
  <path d="M8 84 L8 22 C8 17 11 14 16 14 L146 14 C152 14 156 17 159 22 L172 46 C175 51 176 55 176 61 L176 84 Z" fill="none"/>
  <path d="M14 22 L40 22 L40 46 L14 46 Z M46 22 L72 22 L72 46 L46 46 Z" fill="#1b2638"/>
  <circle cx="27" cy="37" r="5.2" fill="${SKIN}"/>
  <path d="M21.6 36 C22 30 32 30 32.4 35 L27 34 Z" fill="#1d1813"/>
  <path d="M53 46 C53 37 65 37 65 46 Z" fill="#e8b5c6"/>
  <circle cx="59" cy="37.5" r="4.4" fill="${SKIN}" stroke-width="1.4"/>
  <path d="M52.6 38 C52 28 66 28 65.4 38 C63 34 55 34 52.6 38 Z" fill="#e8b5c6"/>
  <path d="M17 24 L22 24 L16 34 Z" fill="#fff" fill-opacity=".22" stroke="none"/>
  <path d="M78 22 L106 22 L106 82 L78 82 Z" fill="#141a2b"/>
  <path d="M82 60 C82 50 86 46 92 46 C98 46 101 50 101 60 L100 66 L84 66 Z" fill="#e2a838"/>
  <circle cx="92" cy="40" r="5.2" fill="${SKIN}"/>
  <path d="M86.6 39 C87 33 97 33 97.4 38 L92 37 Z" fill="#1d1813"/>
  <path d="M86 66 L96 68 L98 80" fill="none" stroke="#2d4170" stroke-width="5"/>
  <path d="M76 82 L108 82 L108 86 L76 86 Z" fill="#9aa1b0"/>
  <path d="M112 22 L142 22 L142 46 L112 46 Z" fill="#1b2638"/>
  <circle cx="130" cy="37" r="5.2" fill="${SKIN}"/>
  <path d="M124.6 36 C125 30 135 30 135.4 35 L130 34 Z" fill="#1d1813"/>
  <path d="M148 22 L156 22 L168 46 L148 46 Z" fill="#a9dcec" fill-opacity=".6"/>
  <path d="M152 30 L156 30 L162 42" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.6"/>
  <path d="M29 85 A15 15 0 0 1 59 85 Z M135 85 A15 15 0 0 1 165 85 Z" fill="#3a2140"/>
  ${tire(44, 11.5)}${tire(150, 11.5)}
  <path d="M172 52 L177 54 L177 62 L173 62 Z" fill="#fff2c0"/>
  <path d="M8 60 L5 60 L5 70 L8 70 Z" fill="#ff4438"/>
  <path d="M170 78 L179 78 L179 86 L170 86 Z M4 78 L12 78 L12 86 L4 86 Z" fill="#3a3f4c"/>
  <path d="M160 30 L164 25"/>
  <ellipse cx="165" cy="24" rx="3" ry="2.2" fill="#dfe4ec"/>
  <rect x="104" y="5" width="34" height="9" rx="2" fill="#121828"/>
</g>
<text x="121" y="12.4" text-anchor="middle" fill="#ffc65c" font-size="7" font-family="var(--font-mono)" font-weight="700">M08</text>
${glow(175, 57)}`,
  },
  /* 4.4 x 1.7 m: the seven-seater every street is full of */
  mpv: {
    w: 188,
    body: [7, 182.4],
    tail: [10.6, 57.6],
    svg: `${shadow(95, 88)}
<g ${line}>
  <path d="M9 85 L7 63 C7 56 8 52 10 47 L17 33.5 C18.2 31 20 29.9 23 29.7 L97 29 C103.5 29 108 30.4 112 33.2 L136.5 50 L163 54.6 C173 56.6 178.6 60 180.4 66 L182.4 76 L181.4 85 Z" fill="#c3c7d4"/>
  <path d="M7.6 71 L181.6 71 L182.4 76 L181.4 85 L9 85 Z" fill="#9aa0b4" stroke="none"/>
  <path d="M22 32.4 L98 31.8" stroke="#eef0f6" stroke-width="1.8"/>
  <path d="M13 56 C60 53.6 120 53.4 168 59.4" fill="none" stroke="#e8eaf2" stroke-width="1.7"/>
  <path d="M21 35 L42 34.6 L42 49.8 L14.4 50.4 Z M46 34.6 L78 34 L78 49.4 L46 49.8 Z M82 34 L97 33.8 C102 33.8 105.6 34.8 108.6 36.8 L126.4 49 L82 49.4 Z" fill="${GLASS}"/>
  ${hijab(58, 42.8, 49.7, "#e8b5c6")}${sitter(98, 41.6, 49.3, "#c8553d")}
  <path d="M22.6 36.6 L29 36.4 L21.4 48.6 L16.6 48.8 Z M49 36.2 L56 36 L51 48 L47.4 48 Z" fill="#fff" fill-opacity=".16" stroke="none"/>
  <path d="M112.4 35.4 L117 38.2 L133.4 49.8 L130.4 49.6 Z" fill="#a9dcec" fill-opacity=".7" stroke-width="1"/>
  <path d="M44 51.6 L44 80 M80 51 L80 82 M122 51.6 C124 60 123 74 118 82" fill="none" stroke-width="1"/>
  <path d="M69 57.4 L76 57.2 M110 57.4 L117 57.6" stroke-width="2"/>
  <path d="M9 85 L7 63 C7 56 8 52 10 47 L17 33.5 C18.2 31 20 29.9 23 29.7 L97 29 C103.5 29 108 30.4 112 33.2 L136.5 50 L163 54.6 C173 56.6 178.6 60 180.4 66 L182.4 76 L181.4 85 Z" fill="none"/>
  ${arch(39, 16, 85)}${arch(149, 16, 85)}${tire(39, 13)}${tire(149, 13)}
  <path d="M57 85.6 L131 85.6" stroke="#3a3f4c" stroke-width="3"/>
  <path d="M167 57.6 C174 58.8 178.4 61.4 180 65.6 L171.6 63.8 Z" fill="#fff2c0"/>
  <path d="M8.6 51.6 L14.4 52 L14 63 L7.2 64 Z" fill="#ff4438"/>
  <path d="M172 77 L182 77" stroke="#3a3f4c" stroke-width="2.6"/>
  <path d="M119.6 50.6 C119 46.6 125.4 45.6 126.6 49.4 L126 51.6 Z" fill="#c3c7d4"/>
  <path d="M25 29.6 L25.6 26 L33 29.4 Z" fill="#9aa0b4" stroke-width="1.1"/>
</g>
${glow(176, 62)}`,
  },
  /* 4.4 x 1.5 m: a taxi, its lamp on the roof */
  taxi: {
    w: 188,
    body: [6.4, 183.6],
    tail: [10.8, 63],
    svg: `${shadow(94, 88)}
<g ${line}>
  <rect x="71" y="28.6" width="27" height="9" rx="2.4" fill="#fff2c0"/>
  <path d="M9 85 L6.4 70 C5.8 62 7 58 11 56.8 L37 53.6 L57 40.6 C60 38.7 63 37.6 67 37.4 L99 37.2 C104 37.2 107 38.2 110.4 40.4 L131 54 L160 57.6 C172 59.4 180 62.6 182 68.6 L183.6 77 L182.6 85 Z" fill="#f2b53a"/>
  <path d="M7 73 L182.8 73 L183.6 77 L182.6 85 L9 85 Z" fill="#c98a24" stroke="none"/>
  <path d="M64 40 L100 39.6" stroke="#ffe09a" stroke-width="1.7"/>
  <path d="M10 60.4 L38 57 C80 55.6 130 56.6 172 63" fill="none" stroke="#ffe09a" stroke-width="1.6"/>
  <path d="M61.6 43.4 C63.4 42.4 65 42 67.4 42 L81 41.8 L81 54.2 L45 54.4 Z M85 41.8 L98 41.7 C102 41.7 104.4 42.4 107.2 44.2 L122 54 L85 54.2 Z" fill="${GLASS}"/>
  ${sitter(68.4, 48.4, 54.2, "#6e5aa8", 4)}${sitter(100, 48, 54.1, "#e9edf5", 4)}
  <path d="M104 43 L108.6 42.6 L126.4 54 L121.4 54 Z" fill="#a9dcec" fill-opacity=".7" stroke-width="1"/>
  <path d="M83 56 L83 82 M126 56 C128 64 127 76 123 82 M46.6 56 C50 62 58 68 59 76" fill="none" stroke-width="1"/>
  <path d="M72 61.4 L79 61.4 M113 61.6 L120 61.8" stroke-width="2"/>
  <path d="M9 85 L6.4 70 C5.8 62 7 58 11 56.8 L37 53.6 L57 40.6 C60 38.7 63 37.6 67 37.4 L99 37.2 C104 37.2 107 38.2 110.4 40.4 L131 54 L160 57.6 C172 59.4 180 62.6 182 68.6 L183.6 77 L182.6 85 Z" fill="none"/>
  ${arch(43, 15.5, 85)}${arch(148, 15.5, 85)}${tire(43, 12.5)}${tire(148, 12.5)}
  <path d="M60 85.6 L131 85.6" stroke="#3a3f4c" stroke-width="3"/>
  <path d="M167 60.4 C175 61.8 180 64.4 181.6 68.4 L171.6 66.6 Z" fill="#fff2c0"/>
  <path d="M7.4 60 L15 58.6 L15.4 66.6 L6.6 67.4 Z" fill="#ff4438"/>
  <path d="M173 78 L183.2 78 M7.6 78 L16 78" stroke="#3a3f4c" stroke-width="2.6"/>
  <path d="M117.6 55.4 C117 51.4 123.4 50.4 124.6 54.2 L124 56.4 Z" fill="#f2b53a"/>
</g>
<text x="84.5" y="35.6" text-anchor="middle" fill="${INK}" font-size="7" font-family="var(--font-mono)" font-weight="700">TAKSI</text>
${glow(177, 64.6)}`,
  },
  /* 3.8 x 1.5 m: a small red hatchback */
  hatch: {
    w: 162,
    body: [6, 156.8],
    tail: [10.2, 61],
    svg: `${shadow(81, 74)}
<g ${line}>
  <path d="M8 85 L6 67 C5.8 60.6 7.4 55.8 10.6 51.6 L20.6 39.6 C22.8 37 25.6 36 29 35.9 L80 35.4 C86 35.4 90 36.8 93.6 39.4 L112.6 53.2 L137 57 C147 58.8 153.4 62 155 68 L156.8 77 L155.8 85 Z" fill="#d8432f"/>
  <path d="M7 72.6 L156 72.6 L156.8 77 L155.8 85 L8 85 Z" fill="#a92c22" stroke="none"/>
  <path d="M28 38.6 L82 38.2" stroke="#ff9a85" stroke-width="1.7"/>
  <path d="M11 58 C50 55.8 100 55.8 144 62.4" fill="none" stroke="#ff9a85" stroke-width="1.6"/>
  <path d="M26.4 41 L52 40.6 L52 53.4 L16.6 53.8 Z M56 40.6 L79 40.3 C83.6 40.3 86.6 41.2 89.4 43.2 L103.4 53.2 L56 53.4 Z" fill="${GLASS}"/>
  ${hijab(80, 47.2, 53.3, "#f3c9a0", 4.2)}
  <path d="M28 42.6 L35 42.4 L26 52.2 L20.4 52.4 Z M59 42.4 L65 42.2 L60 52 L57.4 52 Z" fill="#fff" fill-opacity=".16" stroke="none"/>
  <path d="M87.4 41.4 L92 42.4 L108.6 53.6 L105.4 53.6 Z" fill="#a9dcec" fill-opacity=".7" stroke-width="1"/>
  <path d="M54 55.4 L54 82 M105.4 55.4 C107.6 64 106.8 76 102.6 82" fill="none" stroke-width="1"/>
  <path d="M43 61 L50 60.8 M93 61 L100 61.2" stroke-width="2"/>
  <path d="M8 85 L6 67 C5.8 60.6 7.4 55.8 10.6 51.6 L20.6 39.6 C22.8 37 25.6 36 29 35.9 L80 35.4 C86 35.4 90 36.8 93.6 39.4 L112.6 53.2 L137 57 C147 58.8 153.4 62 155 68 L156.8 77 L155.8 85 Z" fill="none"/>
  <path d="M17 41.6 L22 35.6 L31 35.7" fill="none" stroke-width="3.4"/>
  ${arch(31, 14.6, 85)}${arch(127, 14.6, 85)}${tire(31, 11.8)}${tire(127, 11.8)}
  <path d="M47 85.6 L111 85.6" stroke="#3a3f4c" stroke-width="3"/>
  <path d="M140 59.8 C148 61.2 153.4 64 154.8 68 L144.6 66.4 Z" fill="#fff2c0"/>
  <path d="M8 56.4 L14.6 55.4 L14 66.4 L6.4 67 Z" fill="#ff8a6a"/>
  <path d="M146 78 L156.4 78" stroke="#3a3f4c" stroke-width="2.6"/>
  <path d="M97.6 54.6 C97 50.6 103.4 49.6 104.6 53.4 L104 55.6 Z" fill="#d8432f"/>
</g>
${glow(150, 64)}`,
  },
  /* 4.2 x 1.9 m: a pick-up moving someone's room: mattress, wardrobe, fan, chairs, plant */
  pickup: {
    w: 182,
    body: [5, 178],
    tail: [7, 67],
    svg: `${shadow(92, 84)}
<g ${line}>
  <path d="M12 74 L172 74 L172 84 L12 84 Z" fill="#2b2f3a"/>
  <path d="M86 15 L110 15 L110 60 L86 60 Z" fill="#a8713f"/>
  <path d="M98 17 L98 58" stroke-width="1.1"/>
  <path d="M95.4 36 L95.4 41 M100.6 36 L100.6 41" stroke="#ffd98a" stroke-width="1.4"/>
  <path d="M42 24 C42 20.6 44 19 47 19 L78 19 C81 19 83 20.6 83 24 L83 60 L42 60 Z" fill="#f1ece2"/>
  <path d="M49 19.6 L49 59.4 M57 19.6 L57 59.4 M65 19.6 L65 59.4 M73 19.6 L73 59.4" stroke="#7fa8d8" stroke-width="2.6" stroke-linecap="butt"/>
  <path d="M34.6 57 L34.6 20" stroke-width="2.6"/>
  <circle cx="34.6" cy="14.6" r="8.4" fill="#dfe6f2"/><path d="M34.6 14.6 C33 8 38.4 7.6 38 10.4 C37.6 12.8 35.6 13.6 34.6 14.6 C41 14 41.4 19.4 38.6 19 C36.2 18.6 35.6 16.4 34.6 14.6 C31.8 20.6 27 18 28.6 15.8 C30 14 32.6 14.4 34.6 14.6 Z" fill="#5fa9cf" stroke-width="1"/>
  <path d="M20.4 47 L18.6 27.6 C18.4 25.6 19.4 24.6 21 24.6 C22.8 24.6 23.6 25.6 23.9 27.4 L26 41.4 L38 42.2 C39.6 42.4 40.2 43.4 40 45 L39.6 47 Z" fill="#3fae7a"/>
  <path d="M20.6 47 L39.6 47 L39.4 51 L20.9 51 Z" fill="#59c794"/>
  <path d="M22 51 L20 58 M37.8 51 L39.4 58" stroke="${INK}" stroke-width="4"/><path d="M22 51 L20.4 57 M37.8 51 L39.2 57" stroke="#3fae7a" stroke-width="2"/>
  <path d="M8 58 L10 50 L18 50 L19.4 58 Z" fill="#c8553d"/>
  <path d="M14 50 C8 47 6 42 7 37 C12 39 14 43 14 50 C15 42 18 38 22 37 C22.4 43 19 47.6 14 50 Z" fill="#3f9e52" stroke-width="1.1"/>
  <path d="M7 57 L60 13.6 L112 56" fill="none" stroke="#ffc65c" stroke-width="1.5"/>
  <path d="M6 57 L112 57 L112 75 L6 75 Z" fill="#eceef3"/>
  <path d="M6 69 L112 69 L112 75 L6 75 Z" fill="#c3c8d4" stroke="none"/>
  <path d="M6 57 L112 57 L112 75 L6 75 Z M32 57 L32 75 M59 57 L59 75 M86 57 L86 75" fill="none" stroke-width="1.2"/>
  <path d="M115 85 L115 24 C115 21.4 116.6 20 119 20 L144 20 C149 20 152 21.8 154.4 25.8 L166 46.6 C170.6 49.4 174.2 53.4 175.4 59.6 L176.6 85 Z" fill="#eceef3"/>
  <path d="M115 72 L176 72 L176.6 85 L115 85 Z" fill="#c3c8d4" stroke="none"/>
  <path d="M120.6 27 L141.6 27 C144.8 27 146.8 28.2 148.4 31.2 L156 46.6 L120.6 46.6 Z" fill="${GLASS}"/>
  ${sitter(136, 38.4, 46.5, "#3f9e8a", 5)}
  <path d="M147.4 24.6 L151.4 26.8 L162.4 46.4 L159 46.6 Z" fill="#a9dcec" fill-opacity=".7" stroke-width="1"/>
  <path d="M118 49 L118 82 M159.6 49 C160.6 60 158 70 154 74" fill="none" stroke-width="1"/>
  <path d="M121.6 54.6 L128.6 54.6" stroke-width="2"/>
  <path d="M115 85 L115 24 C115 21.4 116.6 20 119 20 L144 20 C149 20 152 21.8 154.4 25.8 L166 46.6 C170.6 49.4 174.2 53.4 175.4 59.6 L176.6 85 Z" fill="none"/>
  ${arch(145, 14.4, 85)}${tire(38, 11.8)}${tire(145, 11.8)}
  <path d="M19 78 L23 71 L53 71 L57 78" fill="none" stroke-width="2.4"/>
  <path d="M170.4 60 L175.8 61 L176.2 68.4 L171.4 67.6 Z" fill="#fff2c0"/>
  <path d="M5 63 L9 63 L9 71 L5 71 Z" fill="#ff4438"/>
  <path d="M168 79 L178 79 L178 86 L168 86 Z" fill="#3a3f4c"/>
  <path d="M157 41 L161 36"/><ellipse cx="162" cy="34.6" rx="2.2" ry="3.2" fill="#dfe4ec"/>
</g>
${glow(173.6, 64)}`,
  },
  /* 1.9 m: an ojol rider with a delivery box */
  ojol: {
    w: 96,
    body: [8, 87],
    bike: true,
    svg: `<ellipse cx="50" cy="96" rx="40" ry="2.6" fill="#000" opacity=".35"/>
<g ${line}>
  ${tire(27, 10)}${tire(77, 10)}
  <path d="M8 64 L30 64" stroke="#3a3f4c" stroke-width="3"/>
  <rect x="8" y="45" width="20" height="19" rx="2" fill="#1f9d55"/>
  <path d="M8 50 L28 50" stroke="#14763f" stroke-width="1.8"/>
  <path d="M8 45 L28 45" stroke="#7fd9a3" stroke-width="1.4"/>
  <path d="M11 76 C11 71 16 67 28 67 L50 68 L52 77 L13 77 Z" fill="#2b2f3a"/>
  <path d="M20 67 C22 63 30 62 48 64 L49 68 L20 68 Z" fill="#17181d"/>
  <path d="M48 77 L66 77 L66 81 L48 81 Z" fill="#3a3f4c"/>
  <path d="M62 82 C60 74 62 66 66 58 L74 56 C78 64 82 72 84 82 Z" fill="#c8372d"/>
  <path d="M66 60 C70 68 74 76 75 82" fill="none" stroke="#8f2219" stroke-width="2"/>
  <path d="M68 87 C70 81 84 81 86 87 Z" fill="#c8372d"/>
  <path d="M81 66 L85 69 L84 73 L80 71 Z" fill="#fff2c0"/>
  <path d="M70 56 L68 50"/>
  <ellipse cx="67.5" cy="49" rx="3" ry="2" fill="#dfe4ec"/>
  <path d="M41 65 L56 66 L60 80" fill="none" stroke="#2d4170" stroke-width="6.4"/>
  <path d="M58 80 L64 80" stroke="#1b1e27" stroke-width="4"/>
  <path d="M36 66 C35 56 38 47 45 43 L51 45 C53 52 51 60 48 66 Z" fill="#1f9d55"/>
  <path d="M40 47 C38 54 38 60 39 65" fill="none" stroke="#14763f" stroke-width="1.8"/>
  <path d="M64 58.6 L74 56" stroke="#17181d" stroke-width="3"/>
  <path d="M49 47 L58 53 L67 58" fill="none" stroke="#1f9d55" stroke-width="5.4"/>
  <circle cx="67" cy="58" r="2" fill="${SKIN}" stroke-width="1.2"/>
  <circle cx="48" cy="36" r="6.6" fill="#1f9d55"/>
  <path d="M50 33 L55.6 34 L55 39.6 L50 39 Z" fill="#3a2140"/>
  <path d="M43 32 C45 29 49 29 51 30" fill="none" stroke="#7fd9a3" stroke-width="1.6"/>
</g>
${glow(83, 69.5, 5.5)}`,
  },
  /* 1.9 m matic, the rack stacked with parcels between two orange bags */
  courier: {
    w: 98,
    body: [3.6, 89],
    bike: true,
    svg: `${shadow(52, 42, 2.6)}
<g ${line}>
  ${tire(27, 10)}${tire(79, 10)}
  <path d="M9 33 L28 33 L28 48 L9 48 Z" fill="#c99a63"/><path d="M18.5 33 L18.5 48 M12 41 L15.4 41" stroke="#8a5f33" stroke-width="1.6"/>
  <path d="M12 23 L26 23 L26 33 L12 33 Z" fill="#dcb27e"/><path d="M12 27.6 L26 27.6" stroke="#8a5f33" stroke-width="1.6"/>
  <path d="M12 76 C12 71 17 67 29 67 L52 68 L54 77 L14 77 Z" fill="#e9ecf2"/>
  <path d="M24 67 C26 63 32 62 50 64 L51 68 L24 68 Z" fill="#17181d"/>
  <path d="M50 77 L68 77 L68 81 L50 81 Z" fill="#3a3f4c"/>
  <path d="M64 82 C62 74 64 66 68 58 L76 56 C80 64 84 72 86 82 Z" fill="#e9ecf2"/>
  <path d="M68 60 C72 68 76 76 77 82" fill="none" stroke="#a9b0c0" stroke-width="2"/>
  <path d="M70 87 C72 81 86 81 88 87 Z" fill="#e9ecf2"/>
  <path d="M83 66 L87 69 L86 73 L82 71 Z" fill="#fff2c0"/>
  <path d="M72 56 L70 50"/><ellipse cx="69.5" cy="49" rx="3" ry="2" fill="#dfe4ec"/>
  <path d="M4 48 L33 48 L34.6 76 C34.6 79 33 80.4 30 80.4 L8 80.4 C5 80.4 3.6 79 3.6 76 Z" fill="#f07b2c"/>
  <path d="M4 48 L33 48 L33.6 57 L3.8 57 Z" fill="#c95a17"/>
  <path d="M10 48 L10 80 M27 48 L27.6 80" stroke="#ffd98a" stroke-width="1.5"/>
  <path d="M43 65 L58 66 L62 80" fill="none" stroke="${INK}" stroke-width="7"/><path d="M43 65 L58 66 L62 80" fill="none" stroke="#4a4f5e" stroke-width="5"/>
  <path d="M60 80 L66 80" stroke="#1b1e27" stroke-width="4"/>
  <path d="M38 66 C37 56 40 47 47 43 L53 45 C55 52 53 60 50 66 Z" fill="#24427c"/>
  <path d="M43 50 L52 52" stroke="#ffd98a" stroke-width="1.7"/>
  <path d="M66 58.6 L76 56" stroke="#17181d" stroke-width="3"/>
  <path d="M51 47 L60 53 L69 58" fill="none" stroke="${INK}" stroke-width="6.2"/><path d="M51 47 L60 53 L69 58" fill="none" stroke="#24427c" stroke-width="4.2"/>
  <circle cx="69" cy="58" r="2" fill="${SKIN}" stroke-width="1.2"/>
  <circle cx="50" cy="36" r="6.6" fill="#f2f3f7"/>
  <path d="M52 33 L57.6 34 L57 39.6 L52 39 Z" fill="${INK}"/>
  <path d="M43.6 37 L51.4 37" stroke="#e5484d" stroke-width="1.6"/>
</g>
${glow(85, 69.5, 5.5)}`,
  },
  /* three on a scooter: a child in school uniform up front, father, mother with the shopping */
  family: {
    w: 98,
    body: [10, 89],
    bike: true,
    svg: `${shadow(52, 42, 2.6)}
<g ${line}>
  ${tire(27, 10)}${tire(79, 10)}
  <path d="M12 76 C12 71 17 67 29 67 L52 68 L54 77 L14 77 Z" fill="#3b7fc4"/>
  <path d="M18 67 C20 63 30 62 50 64 L51 68 L18 68 Z" fill="#17181d"/>
  <path d="M50 77 L68 77 L68 81 L50 81 Z" fill="#3a3f4c"/>
  <path d="M23 64 L36 66 L40 79" fill="none" stroke="${INK}" stroke-width="7.6"/><path d="M23 64 L36 66 L40 79" fill="none" stroke="#8a4b9e" stroke-width="5.6"/>
  <path d="M38 80 L44 80" stroke="#1b1e27" stroke-width="3.4"/>
  <path d="M15 66 C14 56 17 47 25 44 L31 46 C33 53 32 60 30 66 Z" fill="#8a4b9e"/>
  <path d="M22 50 C18 47 18 38 22 33 L34 34 C36 40 35 46 32 50 Z" fill="#f4a9be"/>
  <path d="M43 65 L58 66 L62 80" fill="none" stroke="${INK}" stroke-width="7"/><path d="M43 65 L58 66 L62 80" fill="none" stroke="${JEANS}" stroke-width="5"/>
  <path d="M60 80 L66 80" stroke="#1b1e27" stroke-width="4"/>
  <path d="M35 66 C34 56 37 47 44 43 L50 45 C52 52 51 60 48 66 Z" fill="#b5793a"/>
  <path d="M27 50 L36 56 L45 57" fill="none" stroke="${INK}" stroke-width="5.6"/><path d="M27 50 L36 56 L45 57" fill="none" stroke="#8a4b9e" stroke-width="3.8"/>
  <circle cx="46" cy="57" r="1.9" fill="${SKIN}" stroke-width="1.1"/>
  <path d="M64 82 C62 74 64 66 68 58 L76 56 C80 64 84 72 86 82 Z" fill="#3b7fc4"/>
  <path d="M68 60 C72 68 76 76 77 82" fill="none" stroke="#24568c" stroke-width="2"/>
  <path d="M70 87 C72 81 86 81 88 87 Z" fill="#3b7fc4"/>
  <path d="M83 66 L87 69 L86 73 L82 71 Z" fill="#fff2c0"/>
  <path d="M57 64 L64 65 L64 72" fill="none" stroke="${INK}" stroke-width="5.6"/><path d="M57 64 L64 65 L64 72" fill="none" stroke="#c8372d" stroke-width="3.8"/>
  <path d="M53.6 64 C53 57 55 52.4 59 50.6 L64 52 C65 57 64 61 62 64.6 Z" fill="#fbfaf5"/>
  <path d="M61.6 52 L62.6 58" stroke="#c8372d" stroke-width="1.8"/>
  <path d="M48 47 L58 56 L69 58" fill="none" stroke="${INK}" stroke-width="6"/><path d="M48 47 L58 56 L69 58" fill="none" stroke="#b5793a" stroke-width="4"/>
  <circle cx="69" cy="58" r="2" fill="${SKIN}" stroke-width="1.2"/>
  <path d="M72 56 L70 50"/><ellipse cx="69.5" cy="49" rx="3" ry="2" fill="#dfe4ec"/>
  <circle cx="61" cy="45.4" r="5.2" fill="#e5484d"/><path d="M62.6 43 L66.8 43.8 L66.4 48.4 L62.6 47.8 Z" fill="${SKIN}" stroke-width="1.1"/>
  <circle cx="46.6" cy="35.4" r="6.6" fill="#23262f"/><path d="M48.6 32.4 L54.2 33.4 L53.6 39 L48.6 38.4 Z" fill="${SKIN}" stroke-width="1.2"/>
  <circle cx="28" cy="36" r="6.4" fill="#f6eedd"/><path d="M30 33 L35.4 34 L34.8 39.4 L30 39 Z" fill="${SKIN}" stroke-width="1.2"/>
  <path d="M12 58 C10 62 9.4 70 10.6 74 L20 74 C21.2 70 20.4 62 18.4 58 Z" fill="#5fb6e8" fill-opacity=".85"/><path d="M12.6 58 C13 54 17.6 54 18 58" fill="none" stroke-width="1.2"/>
</g>
${glow(85, 69.5, 5.5)}`,
  },
  /* the coffee seller on a bicycle: flasks up front, sachets in strings */
  kopi: {
    w: 92,
    body: [5, 84],
    bike: true,
    jam: true,
    svg: `${shadow(46, 38, 2.4)}
<g ${line}>
  ${bicycle(20, 13)}${bicycle(68, 13)}
  <path d="M20 83 L32 60 L56 60 L42 83 Z M32 60 L42 83 M29 52 L34 65 M56 60 L68 83 M56 60 L54 50" fill="none" stroke="#2c8f7d" stroke-width="2.6"/>
  <circle cx="42" cy="83" r="3.4" fill="#8b93a5" stroke-width="1.2"/>
  <path d="M6 60 L30 60 L30 63 L6 63 Z" fill="#3a3f4c"/>
  <path d="M7 41 L25 41 L25 60 L7 60 Z" fill="#f3e6cf"/><path d="M7 46.6 L25 46.6" stroke="#c8553d" stroke-width="2.2"/>
  <path d="M9.6 34 L14 34 L14 41 L9.6 41 Z M16.4 35 L20.8 35 L20.8 41 L16.4 41 Z" fill="#fff" stroke-width="1.1"/>
  <path d="M5.4 62 L5.4 80 M9.6 62 L9.6 78 M13.8 62 L13.8 80 M18 62 L18 77" stroke="#e5484d" stroke-width="3" stroke-dasharray="4 1.2" stroke-linecap="butt"/>
  <path d="M9.6 62 L9.6 78 M18 62 L18 77" stroke="#ffc65c" stroke-width="3" stroke-dasharray="4 1.2" stroke-linecap="butt"/>
  <path d="M25 50 L37 50 C37 53 34 54 31 53.6 C28 54 25 53 25 50 Z" fill="#17181d"/>
  <path d="M32 50 L46 55 L43 72 L43 82" fill="none" stroke="${INK}" stroke-width="7"/><path d="M32 50 L46 55 L43 72 L43 82" fill="none" stroke="#6b6f7f" stroke-width="5"/>
  <path d="M41 83.4 L47.6 83.8" stroke="${SKIN}" stroke-width="3.4"/><path d="M40.4 86 L49 86" stroke="#17181d" stroke-width="2"/>
  <path d="M26 51 C24 41 27 31 34 27 L41 29 C43 37 41 45 38 51 Z" fill="#e9c23f"/>
  <path d="M28 41 L40 41.6" stroke="#b8902a" stroke-width="2"/>
  <path d="M39 31 L47 40 L55 46" fill="none" stroke="${INK}" stroke-width="5.8"/><path d="M39 31 L47 40 L55 46" fill="none" stroke="${SKIN}" stroke-width="3.8"/>
  <path d="M37 30 L42.6 36.4" stroke="${INK}" stroke-width="7"/><path d="M37 30 L42.6 36.4" stroke="#e9c23f" stroke-width="5"/>
  <path d="M50 47 L60 44.6" stroke-width="2.6"/>
  <path d="M35 24 L41 24 L41 29 L36 29 Z" fill="${SKIN}" stroke-width="1.2"/>
  <circle cx="39.6" cy="19.6" r="6" fill="${SKIN}"/>
  <circle cx="43" cy="19.8" r="0.9" fill="${INK}" stroke="none"/><path d="M41.4 22.2 C42.4 23.8 44 23.8 45 22.4" fill="none" stroke-width="1.2"/>
  <path d="M31.4 18.6 C35 16 45 15.4 49.4 18 L47 14.6 C46 9 34 9 33 14.8 Z" fill="#4a7a5c"/>
  <path d="M56 58 L84 58 L81 71 L59 71 Z" fill="#8b93a5"/><path d="M58 62 L82.6 62 M58.6 66.6 L81.8 66.6 M64 58 L65 71 M70 58 L70 71 M76 58 L75 71" stroke-width="0.9"/>
  <path d="M58 42 L64 42 L64 58 L58 58 Z" fill="#d8432f"/><path d="M59 37.6 L63 37.6 L63 42 L59 42 Z" fill="#f2f3f7"/>
  <path d="M66 40 L72.4 40 L72.4 58 L66 58 Z" fill="#3b7fc4"/><path d="M67.2 35.4 L71.2 35.4 L71.2 40 L67.2 40 Z" fill="#f2f3f7"/>
  <path d="M74.4 43 L80.6 43 L80.6 58 L74.4 58 Z" fill="#3fae7a"/><path d="M75.4 38.6 L79.6 38.6 L79.6 43 L75.4 43 Z" fill="#f2f3f7"/>
</g>`,
  },
};
