// Self-contained, transparent harbor illustrations. All paint servers belong to one sprite.
let serial = 0;
const ink = "#39374a",
  wood = "#6e392c",
  leaf = "#226858",
  foam = "#f2ffef";
const p = (d, fill, stroke = "none", width = 1) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const pen = (d, color, width = 1.5) => p(d, "none", color, width);
const oval = (x, y, rx, ry, fill, stroke = "none", width = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const box = (x, y, w, h, r, fill, stroke = "none", width = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const at = (x, y, scale, body, angle = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${body}</g>`;
const mirror = (body) => `<g transform="scale(-1 1)">${body}</g>`;
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");
const sparkle = (x, y, scale = 1) =>
  at(x, y, scale, p("M0 -9C1 -3 2 -2 7 0C2 1 1 3 0 9C-1 3 -2 2 -7 0C-2 -1 -1 -4 0 -9Z", "#fffdd4"));

function canvas(width, height) {
  const prefix = "wh-pier-" + ++serial + "-";
  let defs = "";
  function paint(name, colors, direction = "down") {
    const key = prefix + name;
    const stops = colors
      .map((color, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${color}"/>`)
      .join("");
    defs +=
      direction === "glow"
        ? `<radialGradient id="${key}">${stops}</radialGradient>`
        : `<linearGradient id="${key}" x2="${direction === "down" ? 0 : 1}" y2="${
            direction === "down" ? 1 : 0
          }">${stops}</linearGradient>`;
    return `url(#${key})`;
  }
  function svg(art) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round"><defs>${defs}</defs>${art}</svg>`;
  }
  return { paint, svg };
}

// Shaded shoreline details, drawn around their waterline or roots.
const boulder =
  p("M-14 1L-10 -10L-3 -15L9 -12L15 -3L12 2L-2 5Z", "#417182", "#275568", 1.9) +
  p("M-12 0L-9 -9L-3 -13L7 -11L1 -6L-2 1Z", "#84b2b3") +
  p("M-8 -9L-3 -13L7 -11L1 -8Z", "#e0e2c1") +
  pen("M4 0L8 -5", "#6a939f", 2);
const tuft =
  p(
    "M-13 0Q-23 -6 -17 -11Q-14 -14 -7 -8Q-16 -26 -3 -22Q2 -21 1 -11Q8 -26 14 -17Q16 -13 9 -7Q23 -11 17 -2Q12 5 -13 0Z",
    "#46b967",
    leaf,
    2,
  ) +
  p("M-16 -10Q-8 -12 -5 -3L-13 -7ZM-6 -20Q1 -21 -1 -9ZM4 -12Q10 -21 13 -15L8 -14Z", "#cff05d") +
  pen("M-5 -12L0 -2L7 -9M5 -2L12 -5", "#23835f", 1.6);
const bloom = (x, y, size, color = "#fff5c3") =>
  at(
    x,
    y,
    size,
    repeat(5, (i) => at(0, 0, 1, oval(0, -3.5, 2.9, 3.4, color), 72 * i)) +
      oval(0, 0, 2.6, 2.6, "#ffac1d", "#cc6c28", 0.8),
  );
const garden =
  at(-9, -1, 0.93, tuft, -15) +
  at(10, 1, 0.82, tuft, 12) +
  bloom(-12, -9, 0.9) +
  bloom(1, -5, 0.75, "#ff8171") +
  bloom(13, -10, 0.58);
const wave = pen("M-17 0Q-9 4 0 1Q6 -1 11 1M16 0L19 -1", foam, 2.6);

function croissant(gold) {
  const coil =
    p("M-39 -4C-60 6 -52 29 -26 23Q-22 22 -27 19Q-38 15 -31 1Z", gold, wood, 2) +
    p("M-48 11Q-45 24 -30 22Q-43 18 -41 11Z", "#bd5c1b") +
    p("M-32 -14C-47 -12 -54 3 -47 12Q-43 16 -33 12L-20 0Z", gold, wood, 2) +
    p("M-49 4Q-46 11 -33 6L-30 9Q-46 19 -49 4Z", "#d77811") +
    pen("M-45 1Q-43 -6 -35 -7", "#fff8b8", 3) +
    p("M-14 -22C-24 -28 -43 -15 -39 -2Q-38 3 -29 10Q-25 13 -22 9L-9 -2Z", gold, wood, 2) +
    p("M-38 -6Q-34 2 -24 4L-27 9Q-36 4 -38 -6Z", "#d77319") +
    pen("M-35 -8Q-33 -15 -25 -16", "#fffcc0", 3.5) +
    pen("M-32 -2L-30 0M-44 5L-42 6M-42 18L-39 19", "#a04e19", 1.3);
  return (
    p(
      "M-15 -25Q0 -33 15 -25Q33 -27 39 -14Q56 -6 52 12Q50 28 26 26Q16 25 26 17L27 11L19 9L13 6Q0 9 -13 6L-19 9L-27 11L-26 17Q-16 25 -26 26Q-50 28 -52 12Q-56 -6 -39 -14Q-33 -27 -15 -25Z",
      "#9e4423",
      "#522d27",
      3,
    ) +
    coil +
    mirror(coil) +
    p("M-22 -17Q-21 -29 0 -29Q21 -29 22 -17L16 1Q14 8 6 6Q0 4 -7 6Q-15 8 -17 0Z", gold, wood, 2.4) +
    p("M-19 -13Q-11 2 1 0Q15 -2 20 -13L15 1Q13 6 6 4Q1 2 -8 4Q-13 6 -15 0Z", "#e68516") +
    pen("M-15 -16Q-13 -23 -3 -23M4 -23L10 -21", "#fffac0", 4) +
    pen("M-9 -10L-7 -12M0 -16L3 -14M9 -9L11 -11", "#c76a1d", 1.6) +
    pen("M-4 -2Q3 -5 9 -4", "#ffd042", 2.1)
  );
}

function wharfPost(x, y, scale = 1) {
  return at(
    x,
    y,
    scale,
    oval(0, 4, 12, 3.5, "#14567755") +
      p("M-7 -23V0Q0 6 7 0V-23Z", "#a86137", wood, 2) +
      p("M1 -20V2L6 0V-20Z", "#754132") +
      pen("M-4 -17V-4", "#eaa750", 2.1) +
      oval(0, -23, 7, 3.5, "#ffc675", wood, 2) +
      oval(0, -23, 3.6, 1.3, "#b46e37") +
      pen("M-7 -16Q0 -13 7 -16M-7 -12Q0 -9 7 -12", wood, 4) +
      pen("M-7 -16Q0 -13 7 -16M-7 -12Q0 -9 7 -12", "#ffe397", 2.2) +
      pen("M-8 1Q-5 4 3 3", foam, 2.1),
  );
}

function wharf() {
  const planks = repeat(5, (i) => {
    const x = 50 - 4 * i,
      y = 146 + i * 6.5;
    return (
      p(`M${x} ${y}H${245 + i * 4}l4 6.5H${x - 4}Z`, i % 2 ? "#e89950" : "#f2ae60", "#8b4a31", 1.3) +
      pen(`M${x} ${y + 1.4}h${195 + 8 * i}`, "#ffd688", 1.2)
    );
  });
  return (
    p("M30 178H265V184L255 188H41L30 184Z", "#a15a39", wood, 2.4) +
    pen("M39 181H257", "#e38b44", 2.3) +
    planks +
    pen("M61 169h10m3 0h23m27 5h30m64 -6h18M174 163h11M92 158H73M94 175h8", "#b86a3e", 1.4) +
    pen("M130 174h9m-69 -6h5m74 -5h20M201 175h11", "#ffe39d", 1.9) +
    pen("M40 170Q60 193 84 173M215 173Q236 193 257 169", wood, 5) +
    pen("M40 170Q60 193 84 173M215 173Q236 193 257 169", "#ffde85", 2.7) +
    wharfPost(40, 184) +
    wharfPost(83, 192) +
    wharfPost(215, 192) +
    wharfPost(257, 184)
  );
}

export function bakeryPier(active = false) {
  const { paint, svg } = canvas(300, 210);
  const gold = paint("butter", ["#fff18c", "#ffb126", "#eb8015", "#b95b1c"]);
  const tiles = paint("roof", ["#ffac5d", "#fa613c", "#d53a35", "#a53537"]);
  const wall = paint("cream", ["#e69b55", "#fff1ba", "#ffdf8f"]);
  const hearth = paint(
    "oven",
    active ? ["#fff6a0", "#ffbc20", "#ff5a0d", "#762b32"] : ["#ffc751", "#d35b22", "#6d3131", "#402636"],
    "glow",
  );
  const heat = paint("heat", ["#fff79f9c", "#ffb5164d", "#ffac1300"], "glow");
  const island =
    oval(151, 170, 143, 29, "#12849a4d") +
    oval(152, 167, 129, 24, "#15576f61") +
    p(
      "M9 150Q7 140 31 138Q67 122 116 129L252 126Q289 133 286 153Q300 166 269 175L205 183L66 182Q3 178 9 150Z",
      "#9af1d7",
      "#f1fff0",
      3.2,
    ) +
    p(
      "M18 151Q13 136 57 130L243 123Q277 129 279 149Q283 167 229 171L56 169Q17 167 18 151Z",
      "#e5a751",
      "#865139",
      2.2,
    ) +
    p("M21 145Q27 126 70 127L243 122Q275 129 276 146Q270 161 220 157L44 156Q18 155 21 145Z", "#ffe69a") +
    p("M29 136Q48 115 93 125L217 115Q258 114 275 142L236 151L67 152L36 145Z", "#88cb4f", leaf, 1.8) +
    at(21, 153, 0.78, boulder) +
    at(278, 151, 0.92, boulder) +
    at(269, 158, 0.63, boulder) +
    at(24, 160, 0.85, wave) +
    at(273, 165, 0.95, wave) +
    pen("M14 178q8 4 16 1m60 17q20 5 42 2m47 2q14 1 26 -3m56 -15q13 3 20 -2M138 205h19", foam, 2.3) +
    oval(6, 162, 2.2, 1.7, foam) +
    oval(287, 172, 3, 1.5, foam);
  const tree =
    p("M28 140Q41 122 35 97L41 96Q44 112 54 102L57 106Q41 118 46 140Z", "#ad6433", wood, 2.1) +
    pen("M35 135Q42 122 39 110", "#f6ad53", 2.4) +
    p(
      "M24 110C6 107 7 87 20 85C14 70 33 60 44 72C56 62 72 80 65 90C80 109 56 118 46 111Q34 120 24 110Z",
      "#319957",
      leaf,
      2.4,
    ) +
    p(
      "M14 97Q11 88 25 86Q19 71 35 70Q43 71 46 79Q56 71 63 86Q48 85 48 97Q41 92 36 102Q24 96 23 105Z",
      "#86d64d",
    ) +
    pen("M28 80Q29 74 36 76M17 93L21 91M52 82L56 84", "#dcf764", 3.5) +
    bloom(29, 93, 1, "#ffe3ab") +
    bloom(40, 84, 0.82, "#ff967a") +
    bloom(19, 103, 0.68, "#ff9581") +
    bloom(44, 104, 0.72) +
    at(37, 145, 0.91, garden) +
    at(256, 140, 1, garden);
  const vapor =
    `<g class="wh-smoke" opacity="${active ? 0.97 : 0.78}">` +
    p(
      "M199 30Q188 25 196 19Q195 11 205 13Q210 4 222 10C231 17 221 22 213 20Q209 24 203 23L202 30Z",
      "#fff9dc",
      "#94bfc3",
      1.25,
    ) +
    p("M197 20Q199 15 206 16Q212 8 220 13Q212 13 209 19Q202 17 197 20Z", "#fff") +
    oval(232, 8, 5, 3.7, "#fffbe6") +
    oval(242, 4, 2.4, 1.9, "#fffbe6") +
    "</g>";
  const chimney =
    vapor +
    box(188, 27, 23, 33, 1.5, "#d57548", wood, 2.4) +
    pen("M190 36H208M197 30V36M204 36V42", "#ffd392", 1.8) +
    box(185, 23, 29, 8, 2, "#e04f37", wood, 2.5) +
    pen("M188 25H210", "#ffba73", 2.4);
  const building =
    p("M61 78L201 75L222 38L240 74V144L201 155H61Z", "#edaa61", ink, 3.1) +
    p("M201 78L220 42L239 76L235 123L203 132Z", "#ffda8b") +
    box(60, 78, 143, 77, 2, wall, wood, 2.7) +
    pen("M64 85V154M201 83V151M236 77V142M62 151H198L239 141", wood, 5) +
    pen("M65 98V148M202 94V145M237 83V137", "#cf7d3e", 2.4) +
    p("M210 98Q218 87 229 93V123L210 129Z", "#267a87", wood, 2.8) +
    p("M213 99L226 96V115L213 119Z", "#9fdcce") +
    pen("M219 95V122M211 109L227 105", "#77412f", 2) +
    pen("M209 130L231 124", "#8a4c30", 4) +
    oval(222, 69, 7.2, 8, "#33778a", wood, 2.4) +
    pen("M222 63V75M217 70L227 68", "#fff2bf", 1.8) +
    p("M72 153V117A16 16 0 0 1 104 117V153Z", "#187983", wood, 3) +
    p("M77 129V118A11 11 0 0 1 99 118V129Z", "#bce6cb", "#574237", 1.8) +
    pen("M88 107V129M77 118H99", "#6f4331", 1.9) +
    box(77, 134, 22, 14, 2, "#2aafa1", "#165664", 1.8) +
    oval(99, 134, 2.8, 3, "#ffd249", wood, 1.4) +
    box(69, 152, 38, 6, 2, "#f7cb82", wood, 1.9) +
    box(73, 158, 30, 2.3, 1, "#bb7235");
  const roof =
    p("M207 33Q220 29 225 39L250 75L243 80L212 42Z", "#c03737", wood, 2.8) +
    pen("M222 38L246 74", "#ff9760", 3.5) +
    p("M45 78L78 36Q83 30 95 30H213Q218 30 221 35L206 82H46Z", tiles, wood, 3) +
    pen("M70 47H214M60 59H210M51 71H206", "#973330", 2) +
    pen("M72 44H212M62 56H209M54 68H205", "#ff9360", 2) +
    repeat(3, (row) =>
      repeat(8, (i) => {
        const x = 86 - row * 9 + 16 * i + (row % 2) * 5;
        return pen(`M${x} ${35 + row * 12}l-6 11`, "#af3535", 1.6);
      }),
    ) +
    box(79, 29, 140, 9, 4.5, "#e84b34", wood, 2.2) +
    pen("M85 32H213", "#ffb66b", 2.6) +
    p("M45 75Q125 81 206 76L205 86Q125 91 45 86Q40 84 45 75Z", "#8e442d", wood, 2.3) +
    pen("M46 78Q122 84 204 79", "#ffa65a", 3.2) +
    pen("M63 80L92 38M188 81L204 38", "#823e29", 4) +
    at(132, 43, 1.13, croissant(gold), -4) +
    sparkle(65, 43, 1.13) +
    sparkle(72, 33, 0.5) +
    sparkle(193, 49, 0.92);
  const oven =
    p("M113 143V130C113 87 185 86 185 130V143Z", "#c16040", wood, 2.5) +
    pen(
      "M116 120L127 124M124 108L132 117M140 100L143 112M157 100L155 113M174 110L166 117M182 123L172 125M115 134H126M173 134H184",
      "#ffbd77",
      2,
    ) +
    p("M125 141V130C125 101 173 101 173 130V141Z", hearth, "#5d3030", 3.2) +
    (active ? oval(149, 127, 46, 37, heat) : "") +
    p(
      "M133 139Q125 130 138 120Q137 128 142 129Q149 124 148 113Q159 121 155 130Q162 129 163 122Q172 134 164 139Z",
      active ? "#ffdc42" : "#f38227",
    ) +
    p("M141 139Q137 135 145 129L147 134Q151 131 152 124L158 137L156 140Z", active ? "#fff9ab" : "#ffca4d") +
    (active ? sparkle(161, 113, 0.58) + sparkle(132, 126, 0.47) : "");
  const awning =
    p("M60 80H197L210 99H48Z", "#fff6ce", wood, 2.5) +
    repeat(9, (i) => {
      const top = 60 + i * 15.2,
        bottom = 48 + i * 18;
      return (
        p(`M${top} 81h15.3L${bottom + 18} 99H${bottom}Z`, i % 2 ? "#fff7d8" : "#ff5d42") +
        p(`M${bottom} 98h18v3a9 8 0 0 1 -18 0Z`, i % 2 ? "#ffe7a9" : "#ce3833", wood, 1.4) +
        pen(`M${bottom + 3} 100h12`, i % 2 ? "#fffbea" : "#ff9060", 2.3)
      );
    }) +
    pen("M60 80H197M48 98L60 80M197 80L210 98", wood, 2.2);
  const bun =
    p("M-12 1C-12 -12 12 -12 12 1Q8 8 -9 5Z", gold, wood, 1.9) +
    pen("M-5 -5L-7 -2M1 -6L-1 -2M7 -4L5 -1", "#fff3b1", 2.1);
  const loaf =
    box(-5, -31, 10, 35, 5, gold, wood, 2) + pen("M-1 -26L3 -24M-2 -20L2 -18M-2 -14L2 -12", "#fff2ab", 2.1);
  const display =
    oval(167, 158, 62, 5, "#9d583e70") +
    box(111, 143, 78, 15, 2, "#b36334", wood, 2.3) +
    pen("M117 151H182M121 154H154", "#eea349", 1.8) +
    at(125, 140, 0.99, bun, -8) +
    at(148, 138, 1.24, bun) +
    at(172, 140, 1.04, bun, 9) +
    box(108, 141, 84, 6, 2.6, "#ffc25e", wood, 2) +
    at(206, 146, 0.91, loaf, -15) +
    at(215, 145, 1.08, loaf, 4) +
    at(222, 146, 0.94, loaf, 23) +
    p("M198 140Q215 137 231 141L226 155Q212 162 202 155Z", "#df9139", wood, 2.3) +
    pen("M203 146Q215 149 227 146M205 151Q213 154 225 151M210 142L212 156M220 142L218 156", "#a9542a", 1.4) +
    pen("M200 141Q214 144 229 141", "#ffdb7b", 3) +
    at(54, 156, 0.63, garden) +
    at(245, 152, 0.7, garden);
  return svg(island + tree + wharf() + chimney + building + oven + roof + awning + display);
}

export function beaconPier(lit = false) {
  const { paint, svg } = canvas(164, 190);
  const porcelain = paint("tower", ["#ffe7b1", "#fffcea", "#fff3d2", "#c1d4d1", "#7eabc0"], "across");
  const scarlet = paint("stripe", ["#df422b", "#ff8150", "#fb5438", "#bf3337", "#902f40"], "across");
  const cap = paint("roof", ["#ffba5e", "#ff6942", "#d52e36"]);
  const glass = paint(
    "lens",
    lit ? ["#fff", "#fff9a8", "#ffd23b", "#f88417"] : ["#d5f5df", "#8bd9d9", "#4c94ac", "#365777"],
    "glow",
  );
  const lamp = paint("beam", ["#fffbd8d9", "#ffe04a88", "#ffcb1600"], "glow");
  const sea =
    oval(82, 162, 78, 20, "#0a7f9c50") +
    oval(85, 157, 69, 18, "#175d7a69") +
    p(
      "M10 151C10 139 39 135 54 137L129 136Q147 133 149 145Q164 152 153 164Q146 170 124 169Q107 180 85 175Q63 183 46 173Q23 176 17 166Q5 164 10 151Z",
      "#91e6d8",
      foam,
      3,
    ) +
    p("M16 153Q19 133 49 133L116 132Q140 132 145 149L136 160L96 168L41 166Z", "#48778b", "#285573", 2.4) +
    p("M18 147L36 134L60 139L49 161L26 156Z", "#8cb1b1") +
    p(
      "M26 145Q25 135 48 130L102 128Q144 127 139 147Q138 157 105 158Q71 163 52 155Q26 156 26 145Z",
      "#68b94d",
      leaf,
      2,
    ) +
    p("M30 141Q40 131 66 131H104Q130 133 131 142Q99 155 77 150Q48 151 30 141Z", "#bada58") +
    p("M65 143L81 142Q89 152 112 146L120 152Q90 162 73 154Z", "#ffe398") +
    at(23, 131, 0.95, tuft, -23) +
    at(134, 138, 0.95, tuft, 15) +
    at(20, 147, 0.96, boulder) +
    at(144, 150, 0.9, boulder);
  const towerShape = "M52 58H92L104 142Q93 151 72 150Q50 150 40 142Z";
  const tower =
    oval(78, 146, 42, 6, "#395d4b66") +
    p(towerShape, porcelain, ink, 3) +
    p("M51 67Q71 72 93 67L96 85Q72 91 48 85ZM45 105Q71 112 99 105L102 125Q72 132 42 125Z", scarlet) +
    p("M52 58L92 58L93 68Q72 74 51 68Z", "#5733437a") +
    pen("M56 72L55 81M51 110L50 120", "#ffb777", 3.3) +
    pen("M55 92L54 100M49 131L48 137", "#fffdec", 2.5) +
    pen("M86 94L90 93M81 99L85 98M52 137L56 138", "#9f8e77", 1.4) +
    pen(towerShape, ink, 2.7) +
    p("M40 137Q68 147 103 137L105 145Q72 157 38 145Z", "#406381", ink, 2.4) +
    pen("M45 140Q55 144 64 144M83 145L95 143", "#91bcc3", 2.1) +
    p("M61 149V130Q61 120 70 120Q79 120 79 130V149Z", "#24536c", ink, 2.5) +
    p("M64 146V130Q64 123 70 123Q75 123 75 130V146Z", "#1e9191") +
    pen("M66 131V144M70 126V144", "#51b9a9", 1.8) +
    oval(74, 136, 1.8, 1.8, "#ffdc67", wood, 0.75) +
    box(57, 147, 26, 5, 1.6, "#e5ca9b", ink, 1.8) +
    oval(69, 97, 7.1, 7.6, "#ffba44", ink, 2.2) +
    oval(69, 97, 4.5, 5, "#2b7287", ink, 1.3) +
    pen("M66 97Q67 94 70 94", "#c7ffec", 1.8);
  const flag =
    pen("M72 20V4", ink, 2.4) +
    p("M73 5Q82 1 91 6Q98 9 105 6L99 12L104 17Q95 20 88 15Q81 11 73 15Z", "#ff6242", wood, 1.9) +
    p("M75 7L81 6V12H75Z", "#fff7ce") +
    pen("M85 6L91 9", "#ffc37c", 1.7) +
    oval(72, 4, 2.6, 2.6, "#ffcb52", ink, 1.4);
  const lantern =
    (lit ? oval(72, 42, 72, 42, lamp) : "") +
    flag +
    box(52, 29, 40, 27, 3, glass, ink, 2.6) +
    (lit
      ? oval(72, 41, 9.4, 9.5, "#fff6a3") + oval(72, 41, 5.9, 6, "#fffde4")
      : oval(72, 41, 7.8, 8.1, "#ffc65d", "#a25333", 1.6) + oval(70, 39, 3.6, 3.3, "#fff4a3")) +
    pen("M63 31V53M81 31V53M53 48H91", "#384055", 2.5) +
    pen("M56 37L59 34M56 43L60 39M85 37L88 34", "#f4ffdb", 2.1) +
    p("M47 29C48 24 54 23 60 19L68 15Q72 13 76 15L84 19C90 23 96 24 97 29Q72 33 47 29Z", cap, ink, 2.6) +
    p("M75 16Q86 20 95 28L83 29Q82 21 75 16Z", "#b92e38") +
    pen("M55 26Q60 23 67 20", "#ffdb80", 2.5) +
    oval(72, 15, 4.6, 3.1, "#ff9e37", ink, 1.8) +
    p("M41 53Q72 57 103 53V60Q72 67 41 60Z", "#455777", ink, 2.7) +
    pen("M45 56Q63 59 97 56", "#78a4b4", 2.2) +
    pen("M43 53V43Q70 49 101 43V53M53 45V54M63 46V55M81 46V55M91 45V54", ink, 2) +
    oval(43, 43, 2.1, 2.1, ink) +
    oval(101, 43, 2.1, 2.1, ink) +
    (lit
      ? sparkle(72, 40, 0.84) +
        sparkle(111, 30, 1) +
        sparkle(120, 39, 0.48) +
        sparkle(31, 38, 0.61) +
        pen("M24 46L15 47M30 28L23 23M113 48L127 51", "#fff8a6", 2.7)
      : "");
  const cottage =
    box(123, 101, 9, 17, 1.5, "#d3764a", wood, 1.6) +
    box(121, 99, 13, 5, 1.4, "#ffad67", wood, 1.5) +
    p("M90 123L109 104L138 121V145L116 150L90 146Z", "#ffe8b2", wood, 2.4) +
    p("M118 123L137 119V144L118 148Z", "#e79d58") +
    pen("M118 126V148M91 144L116 148L136 144", "#96543a", 2.5) +
    p("M85 124L104 103L126 106L145 122L119 127L104 111L90 129Z", cap, ink, 2.4) +
    pen("M105 106L121 124M111 111L129 113M117 117L136 119", "#b43c33", 1.6) +
    pen("M89 123L104 106L126 109", "#ffbf68", 2.2) +
    box(97, 126, 14, 13, 2.4, lit ? "#fff48f" : "#7dd9ca", wood, 2) +
    pen("M104 127V138M98 132H110", wood, 1.5) +
    pen("M96 141H112", "#c65732", 3) +
    p("M124 133L132 131V140L124 142Z", "#ffcf66", wood, 1.8) +
    at(134, 151, 0.64, garden);
  const surf =
    at(40, 149, 0.77, garden) +
    at(27, 159, 0.92, boulder) +
    at(53, 161, 0.68, boulder) +
    at(70, 165, 0.46, boulder) +
    at(115, 162, 1.05, boulder) +
    at(133, 163, 0.57, boulder) +
    at(96, 162, 0.63, tuft, -12) +
    bloom(93, 155, 0.57) +
    at(24, 164, 0.89, wave) +
    at(60, 168, 0.86, wave) +
    at(123, 167, 0.96, wave) +
    at(93, 182, 0.82, wave) +
    pen("M6 150Q7 144 11 142M34 177Q42 181 51 179M140 175Q154 174 158 165", foam, 2.4) +
    oval(9, 136, 1.9, 2.6, foam) +
    oval(155, 143, 2.7, 2.4, foam) +
    oval(160, 138, 1.3, 1.3, foam);
  return svg(sea + tower + lantern + cottage + surf);
}
