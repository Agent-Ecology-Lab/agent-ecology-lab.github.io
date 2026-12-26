// Painted from back to front. Each inline drawing needs its own paint servers.
let serial = 0;

const paints = [
  ["#ff9660", "#ec5033", "#ac3536", "#fbcd68"],
  ["#6685ce", "#414f9b", "#343465", "#ffba44"],
  ["#58d3bf", "#219f99", "#206577", "#ffe39a"],
];

function drawing(size, palette, paint) {
  const prefix = `wharf-${++serial}-`;
  const [light, mid, dark, rim] = palette;
  const gradient = (name, a, b) => `<linearGradient id="${prefix}${name}" x2="0" y2="1">
    <stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/>
  </linearGradient>`;
  const url = (name) => `url(#${prefix}${name})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size}" aria-hidden="true" focusable="false"
    fill="none" stroke="#383341" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">
    <defs>
      ${gradient("paint", light, mid)}
      ${gradient("cloth", "#fffef2", "#f7dfb5")}
      ${gradient("glass", "#344e71", "#55b8cb")}
    </defs>
    ${paint({ body: url("paint"), cloth: url("cloth"), glass: url("glass"), light, mid, dark, rim })}
  </svg>`;
}

function eyes(centers, happy, worried = false) {
  return centers
    .map(
      ([x, y], i) => `<g transform="translate(${x} ${y}) scale(${i ? -1 : 1} 1)">
    <ellipse cx="-4" cy="8" rx="6" ry="3.4" fill="#f38474" opacity=".76" stroke="none"/>
    ${
      happy
        ? '<path d="M-4 1Q0-7 4 1" stroke-width="4.2"/>'
        : `
      <ellipse rx="3.8" ry="5.2" fill="#302d38" stroke="none"/>
      <circle cx="-1" cy="-2" r="1.5" fill="white" stroke="none"/>
      ${worried ? '<path d="M-5-7Q1-8 4-12" stroke-width="3"/>' : ""}`
    }
  </g>`,
    )
    .join("");
}

function flourSack({ cloth }, x, y, angle) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})">
    <path fill="${cloth}" d="M-9-15Q-20-27-13-29Q-8-33-3-29Q3-36 7-30Q18-31 14-23L8-15
      C22-10 23 4 26 14Q33 27 20 26Q2 30-18 27Q-32 29-26 16C-24 6-25-7-9-15Z"/>
    <path fill="#d6b98b" stroke="none" d="M8-12Q24 10 12 16Q-3 22-23 18L-26 24Q-1 29 23 24Q28 23 23 15Q19-7 8-12Z"/>
    <path stroke="#fff" stroke-width="4" d="M-17 2Q-16-5-11-7"/>
    <path d="M-7-25L-3-17M7-25L4-17M-4-13L-8-7M4-12L8-7M-21 16L-16 13M20 16L16 13" stroke-width="1.8" stroke="#ae845c"/>
    <path fill="#d18245" stroke-width="2.6" d="M-9-18Q0-16 9-18Q14-18 11-12Q1-10-10-12Q-15-15-9-18Z"/>
    <path d="M10-14Q23-12 18-4M10-14Q13-12 13-5" stroke-width="2.6" stroke="#905232"/>
    <g transform="translate(0 4) rotate(13)" stroke="#985220" stroke-width="1.6" fill="#efaa2c">
      <path d="M0 15V-4" stroke-width="2.5"/>
      <path d="M0-4Q-6-8 0-14Q6-8 0-4ZM0 3Q-9 2-9-6Q-1-5 0 3ZM0 3Q9 2 9-6Q1-5 0 3ZM0 11Q-9 11-10 3Q-1 3 0 11ZM0 11Q9 11 10 3Q1 3 0 11Z"/>
    </g>
  </g>`;
}

function otter(happy) {
  return `<g transform="translate(82 53) rotate(-5)">
    <path fill="#e76538" d="M-23-13Q-39-12-44-24Q-33-30-24-20Q-35-30-26-36Q-18-33-20-17Z"/>
    <path fill="#bd6f45" d="M-20 38Q-22 12-6 11H9Q26 14 24 38Z"/>
    <path fill="#fff0ca" stroke="none" d="M-11 37Q1 11 14 37"/>
    <path fill="#b46843" d="M-30-7C-44-12-36-32-23-21C-10-31 13-30 24-19C37-29 43-8 31-5
      Q38 20 8 24C-21 27-38 15-30-7Z"/>
    <path stroke="#77453c" stroke-width="4" d="M-31-16L-29-14M30-14L31-12"/>
    <path fill="#d99458" stroke="none" d="M-29 3C-28-20 22-24 29-3Q33 14 14 18Q-20 25-29 3Z"/>
    <path fill="#ffe7b7" stroke="none" d="M-27 11Q-23 5-12 6Q-8-1 3 3Q16-2 19 7L28 10Q23 20 6 22Q-17 24-27 11Z"/>
    <path fill="#f34636" d="M-29-10Q-24-30-5-31Q18-33 29-11Q1-19-29-10Z"/>
    <path d="M-21-17Q-3-24 19-18" stroke="#ffac73" stroke-width="2.7"/>
    <path d="M-5-25L-2-26M8-22L11-21M-16-21L-15-22" stroke="#fff2cf" stroke-width="3"/>
    ${eyes(
      [
        [-12, 0],
        [17, 0],
      ],
      happy,
    )}
    <path fill="#342e36" stroke="none" d="M-3 5Q-3 1 3 2Q11 1 9 6Q3 13-3 5Z"/>
    ${
      happy
        ? '<path d="M-4 11Q2 23 10 10Q4 12-4 11Z" fill="#ef7060" stroke-width="2.4"/>'
        : '<path d="M3 7V10M-4 11Q0 14 3 10Q6 14 10 10" stroke-width="2.4"/>'
    }
    <path d="M-15 10L-33 7M-14 14L-30 17M20 10L35 7M20 14L33 16" stroke-width="1.9"/>
  </g>`;
}

function puffin(happy) {
  return `<g transform="translate(87 51) rotate(4)">
    <path fill="#35445b" d="M-26 42Q-27 28-19 22C-42 10-35-25-7-27C22-32 43-2 25 18Q20 23 18 23Q28 29 29 42Z"/>
    <path fill="#fff9dd" stroke="none" d="M-15 41Q-15 20-5 19L9 23Q19 25 19 41Z"/>
    <path fill="#fff9e6" stroke="none" d="M-26 3C-24-14-6-15 1-6C13-20 29-7 26 6Q23 24 2 24Q-23 24-26 3Z"/>
    <path d="M-21 24Q-1 36 21 23L22 30Q1 40-23 31Z" fill="#f46a3f" stroke-width="2.5"/>
    ${eyes(
      [
        [-11, 2],
        [15, 2],
      ],
      happy,
    )}
    <path fill="#f47d35" stroke-width="2.8" d="M-7 9Q-5 2 4 2Q13 2 15 11Q8 20-5 15Z"/>
    <path fill="#ffca4e" stroke="none" d="M-5 8Q1-2 10 7L6 12L-5 10Z"/>
    <path d="M-5 10Q5 ${happy ? 19 : 13} 14 10" stroke-width="2.1"/>
    <path fill="#fdb838" d="M-30-6Q-29-28-11-30Q16-36 23-12L18-8Z"/>
    <path stroke="#fff195" stroke-width="3.6" d="M-22-16Q-19-23-11-24"/>
    <path d="M-1-30Q8-26 8-15" stroke="#cd792d" stroke-width="2"/>
    <path fill="#ffda4e" d="M-28-14Q8-21 31-12Q38-9 29-6Q-1-10-26-5Q-34-5-28-14Z"/>
  </g>`;
}

function rabbit(happy) {
  return `<g transform="translate(79 59) rotate(-5)">
    <path fill="#fff3cd" d="M-20 36Q-20 15-4 14L10 16Q21 17 23 36Z"/>
    <path fill="#0c948d" d="M-22 18Q-19 31 5 24L20 34L14 23Q23 22 22 16Z"/>
    <path fill="#fff4d9" d="M-30-1Q-29-13-18-17C-45-47-23-66-11-44Q-6-34-5-21L3-21
      C5-34 12-62 24-51Q35-41 16-17Q30-11 30 2Q37 23 2 23Q-39 23-30-1Z"/>
    <path fill="#f9a995" stroke="none" d="M-15-22C-26-33-27-49-21-46Q-16-45-11-23ZM9-21Q14-47 20-46Q26-40 13-20Z"/>
    <path fill="#f2d6ac" stroke="none" d="M-28 9Q-21 16 0 17Q23 17 29 8Q25 21 1 21Q-23 21-28 9Z"/>
    <path d="M-9-15Q-6-20-3-15Q0-21 4-16" stroke="#e4c298" stroke-width="2.1"/>
    ${eyes(
      [
        [-13, 0],
        [15, 0],
      ],
      happy,
    )}
    <path d="M-3 5L2 9L6 5Z" fill="#f4887a" stroke-width="2.3"/>
    <path d="M-4 10Q0 14 2 9Q5 14 9 10" stroke-width="2.5"/>
    <g transform="translate(20 -19)" fill="#f25f65" stroke-width="2.4">
      <path d="M0 0Q-12-16-13-7Q-16 7 0 0Q15 13 14-5Q13-11 0 0Z"/>
      <circle r="4" fill="#ffc15a"/>
    </g>
  </g>`;
}

function flag(x, y, h, fill) {
  return `<g transform="translate(${x} ${y})">
    <path d="M0 1V${h}" stroke-width="5"/>
    <path fill="${fill}" stroke-width="2.9" d="M-1 2Q-14-2-29 5L-20 9L-26 16Q-13 12-1 16Z"/>
    <path stroke="#fff4c9" stroke-width="3" d="M-8 5V11"/>
    <circle r="3.5" stroke-width="2.2" fill="#ffce63"/>
  </g>`;
}

function cabin({ cloth, glass, body, rim }, tug) {
  return `<g transform="translate(${tug ? "12 49 rotate(-3)" : "17 40 rotate(-4)"})">
    <path d="M7 44V7H57V48Z" fill="${cloth}"/>
    <path d="M7 16V8H54V16Z" fill="#d4a071" stroke="none"/>
    <path d="M15 17H33V33H15ZM39 17H49V33H39Z" fill="${glass}" stroke-width="2.8"/>
    <path d="M19 25L24 20M25 28L29 24M42 24L45 21" stroke="#c5f9fa" stroke-width="2.6"/>
    <path d="M3 1Q26-2 59 1Q65 7 60 10H2Q-3 7 3 1Z" fill="${body}"/>
    <path d="M8 4H24" stroke="${rim}" stroke-width="2.2"/>
  </g>`;
}

function gear(p, index) {
  if (index === 0)
    return `
    <path d="M139 84L36 16L17 76" stroke-width="2.2"/>
    ${flag(39, 8, 37, "#e95437")}
    ${cabin(p, false)}
    <path d="M161 84L173 61M167 66L177 70" stroke-width="4"/>
    <circle cx="174" cy="60" r="4.5" fill="${p.rim}"/>`;
  if (index === 1)
    return `
    <path fill="#fff8e8" stroke="#7b7580" stroke-width="2.5" d="M36 22Q25 20 25 16Q11 19 13 11Q16 4 24 9Q29 3 34 10Q44 11 36 22Z"/>
    <g transform="rotate(-8 39 52)">
      <path fill="#424463" d="M24 53V25H50V53Z"/>
      <path d="M25 36H49V44H25Z" fill="#ee633e" stroke="none"/>
      <rect x="20" y="21" width="34" height="9" rx="4" fill="${p.rim}"/>
    </g>
    ${cabin(p, true)}
    ${flag(164, 16, 65, "#ffb438")}
    <path d="M164 32L183 77" stroke-width="2.3"/>`;
  return `<path d="M22 83L122 13L186 79" stroke-width="2.4"/>
    <path fill="#fff1cf" d="M116 22Q90 31 37 68L115 73Z"/>
    <path d="M119 14V84H126V14Z" fill="#b66e41"/>
    <path fill="${p.cloth}" d="M127 18Q174 31 181 68Q157 63 127 72Z"/>
    <path fill="#64cbb4" stroke="none" d="M129 32Q154 39 165 44Q169 49 172 55Q148 44 129 43Z"/>
    <path stroke="#fff" stroke-width="3" d="M134 25Q146 30 151 34"/>
    <path d="M116 76L181 71" stroke-width="5"/>
    ${flag(122, 6, 22, "#ee6555")}
    <path d="M25 82V61L61 77" stroke-width="3.3"/>
    <circle cx="25" cy="59" r="4" fill="${p.rim}"/>`;
}

function porthole(p, x, y, r) {
  return `<g transform="translate(${x} ${y})">
    <circle r="${r}" stroke-width="2.8" fill="${p.rim}"/>
    <circle r="${r - 3}" stroke-width="1.9" fill="${p.glass}"/>
    <path d="M-2 0L1-3" stroke="#fff" stroke-width="2.4"/>
  </g>`;
}

function buoy(x, y) {
  return `<g transform="translate(${x} ${y}) rotate(15)">
    <circle r="11" stroke-width="12"/>
    <circle r="11" stroke="#fff4db" stroke-width="7"/>
    <path d="M-4-10Q0-12 4-10M10-4Q12 0 10 4M-4 10Q0 12 4 10M-10-4Q-12 0-10 4" stroke="#ed5134" stroke-linecap="butt" stroke-width="7.5"/>
  </g>`;
}

function hull(p, index) {
  const tug = index === 1;
  const top = ["M13 81Q101 95 186 74", "M10 84L116 87L124 80L186 78", "M11 76Q93 98 189 70"][index];
  const bottom = [
    "Q177 112 148 123Q99 130 40 122Q19 112 13 81Z",
    "Q184 112 158 123Q90 130 32 122Q15 115 10 84Z",
    "Q172 114 141 123Q98 130 48 123Q23 113 11 76Z",
  ][index];
  const trim = ["M16 90Q103 104 182 83", "M13 93L119 96L127 89L183 87", "M16 86Q96 107 184 80"][index];
  return `
    <path d="${top}${bottom}" fill="${p.body}"/>
    <path d="M32 111Q98 124 161 108L174 97Q169 115 148 122Q93 128 45 121Z" fill="${p.dark}" stroke="none"/>
    <path d="M44 113Q98 122 155 111" stroke="${p.rim}" stroke-width="3.2"/>
    <path d="${trim}" stroke="${p.dark}" stroke-width="5"/>
    <path d="${top}" stroke-width="11.5"/>
    <path d="${top}" stroke="${p.rim}" stroke-width="5"/>
    <path d="M31 96Q50 123 68 92M128 91Q145 116 161 87" stroke-width="5"/>
    <path d="M31 96Q50 123 68 92M128 91Q145 116 161 87" stroke="#ffe3ac" stroke-width="2.2"/>
    ${porthole(p, 83, 104, 9)}
    ${porthole(p, 109, 104, 9)}
    ${
      tug
        ? `<g transform="translate(44 100) rotate(-14)">
      <circle r="12" stroke-width="11"/><circle r="12" stroke="#55536c" stroke-width="5"/>
      <path d="M-9-7Q-6-12-1-12" stroke="#a3a8c1" stroke-width="2.5"/>
      <path d="M0-12L4-18" stroke="#ffe0a0" stroke-width="4"/>
    </g>${buoy(153, 98)}`
        : `${buoy(44, 98)}
      <g transform="translate(154 101) rotate(-12)" stroke="#fff5d1" stroke-width="2.8">
        <circle cy="-7" r="3"/><path d="M0-4V10M-5-2H5M-9 4Q0 16 9 4M-9 4L-9 8M9 4L9 8"/>
      </g>`
    }
    <path d="M68 108L68 109M126 107L126 108M173 94L173 95" stroke="${p.rim}" stroke-width="3"/>
  `;
}

function paws(index) {
  const color = ["#d58b56", "#455779", "#fff4d9"][index];
  return [65, 103]
    .map(
      (x, i) => `<g transform="translate(${x} 87) rotate(${i ? 15 : -15})">
    <path d="M-9 0C-9-11 8-11 9-1S-10 10-9 0Z" fill="${color}" stroke-width="3.2"/>
    ${
      index === 1
        ? '<path d="M-5-1Q-1-6 4-3" stroke="#7386a5" stroke-width="2.2"/>'
        : '<path d="M-3 1V4M2 1V4" stroke-width="1.7"/>'
    }
  </g>`,
    )
    .join("");
}

function wake() {
  return `<g stroke="#39899b" stroke-width="2.4" fill="#a6edef">
    <path d="M6 116Q13 110 23 116Q12 105 22 105Q30 107 33 116Q42 111 55 120Q80 125 117 123
      Q143 122 159 116Q168 109 176 111Q182 100 187 106Q191 111 182 116Q193 112 196 119
      Q191 125 176 123Q164 129 149 127Q136 132 124 129Q95 134 70 129Q44 131 34 126Q17 126 6 116Z"/>
    <path stroke="white" stroke-width="3" d="M20 119L27 120M40 118Q47 117 52 121M63 124Q76 128 88 125M114 126Q132 127 145 123M163 118Q169 114 176 116"/>
    <path d="M11 105Q1 101 5 96Q10 93 11 105ZM186 98Q189 86 195 91Q198 96 186 98Z" fill="#e2fffc"/>
    <path d="M30 132H43M89 136H112M153 133H168" stroke="#80d6dd"/>
  </g>`;
}

export function flourBoat(index, selected = false) {
  return drawing(
    "200 140",
    paints[index],
    (p) => `
    <ellipse cx="100" cy="123" rx="90" ry="11" fill="#196478" opacity=".3" stroke="none"/>
    ${gear(p, index)}
    ${[otter, puffin, rabbit][index](selected)}
    ${flourSack(p, index === 1 ? 138 : 141, index === 2 ? 62 : 60, index === 1 ? -6 : 8)}
    ${hull(p, index)}
    ${paws(index)}
    ${wake()}
  `,
  );
}

export function bakerCat(mood = "neutral") {
  const happy = mood === "happy";
  const worried = mood === "worried";
  return drawing(
    "100 100",
    ["#ffbf58", "#f49239"],
    ({ body, cloth }) => `
    <path fill="#e44337" d="M22 72Q12 89 32 92Q57 99 68 90L87 97L84 87L95 83Q84 71 69 78Z"/>
    <path d="M27 85Q40 93 61 88M77 82L84 81" stroke="#ff8d60" stroke-width="3"/>
    <path fill="#f65b3b" d="M62 82Q55 91 67 96Q77 98 76 87Q75 79 62 82Z"/>
    <path fill="${body}" d="M12 47Q5 32 10 19Q17 15 32 30Q50 24 68 30Q83 15 90 19
      Q95 32 88 47Q98 69 79 78C65 86 35 86 21 78Q2 69 12 47Z"/>
    <path fill="#fb9081" stroke="#a45137" stroke-width="2" d="M16 40Q13 32 15 25L27 35ZM84 40Q87 32 85 25L73 35Z"/>
    <path fill="#c8602a" stroke="none" d="M12 52L24 57L11 58ZM12 65L24 63L15 70ZM88 52L76 57L89 58ZM88 65L76 63L85 70Z
      M36 33L41 45L43 35ZM45 35Q50 56 55 35ZM57 35L59 45L64 33Z"/>
    <path fill="#fff2cc" stroke="none" d="M17 71Q23 64 37 65Q40 58 50 59Q60 58 63 65Q77 64 83 71Q75 81 50 82Q25 81 17 71Z"/>
    ${eyes(
      [
        [33, 55],
        [67, 55],
      ],
      happy,
      worried,
    )}
    <path fill="#9c4a3a" stroke-width="2.2" d="M45 60Q50 57 55 60Q54 64 50 65Q46 64 45 60Z"/>
    ${
      happy
        ? '<path d="M42 67Q50 83 58 67Q50 70 42 67Z" fill="#f27670" stroke-width="2.7"/>'
        : worried
          ? '<path d="M43 72Q50 65 57 72" stroke-width="3"/>'
          : '<path d="M50 65V68M42 68Q46 73 50 68Q54 73 58 68" stroke-width="2.7"/>'
    }
    <path d="M21 64L3 60M22 69L5 74M79 64L97 60M78 69L95 74" stroke-width="2.3"/>
    <g transform="rotate(-6 50 33)">
      <path d="M27 29C10 24 20 3 35 10C40-1 61-1 65 11C80 3 90 24 73 29L72 38Q50 33 28 38Z" fill="${cloth}"/>
      <path d="M28 30Q50 24 72 30" stroke-width="2.9"/>
      <path d="M36 21L39 26M63 20L61 26" stroke="#c8ab86" stroke-width="2.7"/>
      <path d="M43 11Q48 6 56 10" stroke="white" stroke-width="4"/>
    </g>
  `,
  );
}
