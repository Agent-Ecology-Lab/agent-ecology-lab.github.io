// Original Saltwind Bay scenery. Coordinates in a 800 × 500 stage.
export const coin =
  '<svg class="wb-coin" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="14" r="11" fill="#eb941c" stroke="#9c5513" stroke-width="1.6"/><circle cx="13" cy="12" r="10.8" fill="#ffdf66" stroke="#b6691d" stroke-width="1.3"/><circle cx="13" cy="12" r="8" fill="#ffb538" stroke="#fff09d" stroke-width="1.6"/><path d="m13 5.6 2.1 4.1 4.5.7-3.4 3.2.8 4.3-4-2.1-4 2.1.8-4.3-3.4-3.2 4.5-.7Z" fill="#ffef94" stroke="#e48813" stroke-width=".7"/></svg>';
export const loaf = `<svg viewBox="0 0 62 48" aria-hidden="true" class="wb-loaf">
  <g transform="rotate(-14 31 25)" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 27C4 16 14 8 27 7 44 5 55 13 58 24 60 32 56 39 44 40L15 40Q3 39 4 27" fill="#c16b2a" stroke="#7d411d" stroke-width="3.2"/>
    <path d="M5.6 26C6 17 15 8 28 8 47 7 56 16 56 26 56 32 50 33 43 34H17Q5 34 5.6 26" fill="#ffb441"/>
    <path d="M10 21Q25 0 49 16Q34 12 10 24" fill="#ffdb77"/>
    <path d="M18 11Q17 18 24 21M28 9Q28 14 35 19M38 10Q39 14 45 17" stroke="#cb6e29" stroke-width="5" fill="none"/>
    <path d="M19 11Q20 15 24 19M29 9Q30 13 35 17M39 10Q40 13 45 15" stroke="#fff1b6" stroke-width="3.6" fill="none"/>
    <path d="M11 27l1-2m4 4 2-1m26-3 1-1m6 3h.1" stroke="#ffe693" stroke-width="2.9"/>
  </g></svg>`;
const cloud = (x, y, s) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 36q3-14 26-12C20 4 48-4 60 5 76-15 116-2 113 20Q142 11 146 29Q164 26 170 36Z" fill="var(--cloud)"/><path d="M17 36q16-13 36-9 17-19 44-8 25 4 29 11l34 6" fill="var(--haze)" opacity=".4"/><path d="M17 44h49m9 0h19" stroke="var(--cloud)" stroke-width="4" stroke-linecap="round"/></g>`;
function port() {
  let coast = "";
  for (let i = 0; i < 32; i++) {
    const x = i * 27 - 6,
      y = Math.round(147 - 19 * Math.cos(i * 0.42) - 12 * Math.sin(i * 1.7)),
      w = 24 + (i % 3) * 3;
    const roof = ["#cc7353", "#f2a56c", "#52878d", "#d85b41"][i % 4];
    coast += `<g transform="translate(${x} ${y})"><rect width="${w}" height="62" fill="${
      ["#fff4ce", "#f7c79a", "#ffeac1"][i % 3]
    }"/><rect width="7" height="62" fill="#b7725b" opacity=".28"/><path d="M-2 1v-3l13-12h${
      w - 15
    }l8 15" fill="${roof}"/><path d="M0 0l10-10 10 10" fill="#ffedc2"/><path d="M9 10v5m11-5v5M9 24v6" stroke="#5795a0" stroke-width="5"/><path d="M9 9v3m11-3v3" stroke="#ffdb7f" stroke-width="4"/></g>`;
  }
  return coast;
}
function shore(x, flip) {
  let leaves = "";
  for (let i = 0; i < 10; i++) {
    const k = i % 2 === 0;
    leaves += `<g transform="translate(${i * 10 - 16} ${14 * Math.sin(i * 1.2) + i * 5}) rotate(${
      -42 + i * 9
    })"><path d="M0 38Q-26 9-8-17Q13-1 0 38" stroke="#1a6866" stroke-width="2.3" fill="${
      k ? "#65bf75" : "#33866c"
    }"/><path d="M0 35L-7-6" stroke="${k ? "#c8dd7d" : "#79bd69"}" stroke-width="2.5"/></g>`;
  }
  return `<g transform="translate(${x} 457) scale(${flip} 1)"><path d="M-15-28L16-8 54-4 77 23 105 32 124 61H-15" fill="#228d95" stroke="#fffeca" stroke-width="7"/><path d="M0-41L38-9 49 5 79 18 108 52H0" fill="#33596b"/><path d="M8-24l34 9 12 29-34 24M64 20l17-8 25 29-19-2" fill="#85928b"/>${leaves}<g stroke="#d77935" stroke-width="2" fill="#ffc052"><circle cx="46" cy="25" r="8"/><circle cx="23" cy="6" r="6"/><circle cx="33" cy="36" r="7"/></g></g>`;
}
const gull = (x, y, s) =>
  `<path class="wb-gull" d="M-15-5Q-5-5 0 3Q6-5 16-4Q4-8 0 0Q-5-9-15-5Z" fill="#28566b" stroke="#28566b" stroke-width="1.5" transform="translate(${x},${y}) scale(${s})"/>`;
function water() {
  let sea = "";
  let z = 142;
  const rand = (n) => {
    z = (z * 16807) % 2147483647;
    return Math.floor((z / 2147483647) * n);
  };
  for (let i = 0; i < 126; i++) {
    const x = rand(800),
      y = 190 + rand(310),
      w = rand(28) + 8;
    sea += `<path d="M${x} ${y}q${w * 0.3} -3 ${w * 0.5} 0t${w * 0.5} 0" opacity=".${
      rand(3) + 1
    }" fill="none" stroke="${i % 5 === 0 ? "#0b7886" : "#e6fff0"}" stroke-width="${
      1 + rand(3)
    }" stroke-linecap="round"/>`;
  }
  for (let i = 0; i < 22; i++) {
    const offset = i * 3 + 10,
      y = 192 + i * 6;
    sea += `<path d="M${452 + rand(offset) - offset} ${y}h${12 + rand(45)}" stroke="#fff8c1" stroke-width="${
      1 + rand(4)
    }" stroke-linecap="round" opacity=".${i < 9 ? 6 : 3}"/>`;
  }
  for (let i = 0; i < 26; i++)
    sea += `<path class="wb-glint" style="animation-delay:-${
      i * 117
    }ms" d="M0-9Q0 0-6 0Q0 0 0 9Q0 0 6 0Q0 0 0-9" fill="#fffedf" transform="translate(${rand(785)},${
      rand(285) + 196
    }) scale(.${4 + rand(6)})"/>`;
  return sea;
}
export function bay(mode) {
  return `<svg class="wb-bay" viewBox="0 0 800 500" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="wb-heaven" x2="0" y2="1"><stop stop-color="var(--sky)"/><stop offset=".7" stop-color="var(--air)"/><stop offset="1" stop-color="var(--haze)"/></linearGradient>
      <linearGradient id="wb-ocean" x2="0" y2="1"><stop stop-color="var(--tide)"/><stop offset=".55" stop-color="var(--sea)"/><stop offset="1" stop-color="var(--deep)"/></linearGradient>
      <radialGradient id="wb-sun"><stop stop-color="#fff7b3"/><stop offset="1" stop-color="#ffe98f" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="800" height="200" fill="url(#wb-heaven)"/>
    <circle cx="461" cy="85" r="123" fill="url(#wb-sun)" opacity=".76"/>
    <circle cx="461" cy="85" r="45" fill="#fff5b2" opacity=".46"/>
    <circle cx="461" cy="85" r="35" fill="#fffacd"/>
    ${
      mode === 2
        ? '<circle cx="448" cy="73" r="31" fill="#5e6497"/>' +
          Array.from(
            { length: 50 },
            (_, i) =>
              `<circle class="wb-glint" style="animation-delay:-${i * 211}ms" cx="${(i * 127) % 800}" cy="${
                (i * 37) % 112
              }" r="${1 + (i % 2)}" fill="#fff1be"/>`,
          ).join("")
        : ""
    }
    <g opacity=".88">${cloud(-31, 35, 0.96)}${cloud(226, 48, 0.84)}${cloud(478, 87, 0.6)}${cloud(
      601,
      12,
      1.24,
    )}</g>
    <path d="M0 65q65-12 126 35Q192 110 226 80Q255 61 340 130Q397 143 428 123Q486 99 538 121Q603 62 675 97Q761 51 804 60V211H0Z" fill="var(--far)"/>
    <path d="M0 94Q67 75 114 141Q174 107 238 132Q290 99 340 142Q389 110 460 154Q551 149 607 111Q657 81 705 145Q766 86 802 94V192H0" fill="var(--hill)"/>
    <g opacity="${mode === 2 ? 0.52 : 0.88}">${port()}</g>
    <path d="M0 166q19-13 44-2t42 6q9-14 51-6t85 8q29-25 54-6 30-4 59 7 46 7 57 4l39 6h63q19-9 42-9 23-27 56-10 39-21 90-1 17-16 34-3 47-36 88-19v55H0Z" fill="var(--coast)"/>
    <path d="M0 171q35-19 76 4l70-2q132-17 254 14L0 201m800-51q-55-8-92 25l-101 2-72 11h265Z" fill="#316565"/>
    <rect y="187" width="800" height="313" fill="url(#wb-ocean)"/>
    <path d="M0 187H800" stroke="#fbffd7" stroke-width="2" opacity=".75"/>
    <path d="M0 218q98 43 238 25t189-12q104 23 193 4t182-17V199q-132 8-200 12t-156-1q-132-14-221 0T0 205Z" fill="#fffde2" opacity=".14"/>
    <path d="M0 297Q73 334 203 295t215-17q136 39 238 12T803 278V243Q747 255 693 262T515 259Q479 259 376 247T183 266T0 259Z" fill="#ccfff5" opacity=".1"/>
    <path d="M0 442Q95 404 188 444t204 9q158-48 243-17t165-14v78H0Z" fill="#004577" opacity=".12"/>
    ${water()}
    ${gull(356, 48, 0.9)}${gull(384, 59, 0.55)}${gull(546, 49, 0.73)}${shore(0, 1)}${shore(800, -1)}
    <g fill="#00596c" opacity=".29">${[0, 1, 2, 3]
      .map(
        (i) =>
          `<path d="M0 0q10-9 21 0Q11 8 0 0L-7 4v-8Z" transform="translate(${256 + i * 10} ${
            374 + i * 15
          }) rotate(-21)"/>`,
      )
      .join("")}</g>
    <path d="M-4 11Q61 84 173 1M628-2Q704 68 805 8" stroke="#674738" stroke-width="3.5" fill="none"/>
    ${[12, 36, 60, 84, 108, 132, 156, 654, 678, 702, 726, 750, 774, 798]
      .map(
        (x, i) =>
          `<path d="M-9 0L1 22L9 0Z" fill="${
            ["#ff6553", "#fff0a9", "#21b698", "#ffab30"][i % 4]
          }" stroke="#744337" stroke-width="1.6" transform="translate(${x},${
            x < 200 ? 44 - (x - 74) ** 2 / 230 : 35 - (x - 720) ** 2 / 230
          }) rotate(${(x < 200 ? 70 - x : 722 - x) / 2.2})"/>`,
      )
      .join("")}
  </svg>`;
}
export const deliveryBoat = `<svg viewBox="0 0 150 104" aria-hidden="true">
  <ellipse cx="72" cy="88" rx="65" ry="11" fill="#175069" opacity=".4"/>
  <g stroke="#513329" stroke-width="3.4" stroke-linejoin="round">
  <path d="M38 50V8l-27 6 27 8" fill="#f45a40"/>
  <rect x="28" y="31" width="50" height="35" rx="6" fill="#fff4d1"/>
  <rect x="21" y="26" width="64" height="10" rx="4" fill="#ff8a3d"/>
  <rect x="35" y="41" width="15" height="16" rx="3" fill="#79c9de"/>
  <rect x="56" y="41" width="15" height="16" rx="3" fill="#79c9de"/>
  <path d="M80 65L78 47Q79 37 89 43Q85 25 96 24Q104 24 106 36Q111 20 121 33Q126 36 122 48L118 61" fill="#ffb445"/>
  <path d="M111 39l7 4m-26-9 9-2" stroke="#fff2bd"/>
  <path d="M10 61Q69 68 138 53L112 86Q66 98 26 86Z" fill="#e65d41"/>
  <path d="M21 78q64 11 105-9l-14 17Q66 98 26 86Z" fill="#11485b"/>
  <path d="M11 63Q69 70 136 55" stroke="#fdf6d5" stroke-width="6"/>
  <circle cx="54" cy="78" r="9" fill="none" stroke="#ffedd7" stroke-width="5"/>
  </g><path d="M1 84q42 19 86 11 45-4 57-25" fill="none" stroke="#eaffec" stroke-width="5" stroke-linecap="round"/>
  </svg>`;
