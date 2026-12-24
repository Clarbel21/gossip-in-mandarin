// Backdrops behind the cast, one per show: simple shapes, blurred so the
// characters stay in focus. Rendered to web/src/assets/scenes/<seriesId>.webp:
//   PLAYWRIGHT=/path/to/playwright-core node docs/design/scenes/render.cjs
const W = 900
const rect = (x, y, w, h, fill, r = 0, o = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" opacity="${o}"/>`
const dot = (x, y, r, fill, o = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="${o}"/>`
const glow = (x, y, r, color, o = 0.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${o}" filter="url(#glow)"/>`
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
const wall = (a, b) => `<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`

const plant = (x, y, s, c = '#3f7a5c') => `<g transform="translate(${x} ${y}) scale(${s})">${many(7, (i) => `<ellipse cx="0" cy="-70" rx="17" ry="72" fill="${c}" opacity="${0.75 + (i % 3) * 0.12}" transform="rotate(${-66 + i * 22})"/>`)}${rect(-38, -8, 76, 70, '#c98b62', 12)}</g>`
const lamp = (x, len, color, light) => `${rect(x - 3, 0, 6, len, '#1c1226')}<path d="M${x - 78} ${len + 70} Q${x - 70} ${len} ${x} ${len} Q${x + 70} ${len} ${x + 78} ${len + 70} Z" fill="${color}"/>${rect(x - 62, len + 66, 124, 12, light, 6)}${glow(x, len + 110, 120, light, 0.55)}`

export const SCENES = {
  // 火锅店, Friday night
  'dating-01': [wall('#3a2140', '#7b3b45'), `
    ${rect(60, 90, 780, 380, '#241833', 16)}
    ${many(26, (i) => rect(80 + (i * 137) % 740, 200 + (i * 71) % 240, 22, 32, ['#f2b45a', '#ffd89a', '#e67e5a'][i % 3], 3, 0.75))}
    ${rect(318, 90, 14, 380, '#6d3a4d')}${rect(570, 90, 14, 380, '#6d3a4d')}
    ${lamp(180, 60, '#d8463f', '#ffd08a')}${lamp(450, 20, '#d8463f', '#ffd08a')}${lamp(720, 60, '#d8463f', '#ffd08a')}
    ${rect(0, 560, 900, 340, '#5a2c38')}${rect(0, 545, 900, 26, '#a45a4b')}`],
  // family living room, evening
  'family-01': [wall('#e9c39a', '#c98a66'), `
    ${rect(90, 80, 250, 190, '#f7e6cc', 10)}${rect(112, 102, 206, 146, '#8fae9b', 6)}${dot(260, 150, 26, '#f6d58c')}
    ${rect(610, 60, 230, 300, '#6f8fa8', 10)}${rect(720, 60, 10, 300, '#f5e2c8')}${rect(580, 40, 44, 360, '#b7564b', 18)}${rect(826, 40, 44, 360, '#b7564b', 18)}
    ${dot(465, 130, 40, '#c43d38')}${rect(459, 165, 12, 110, '#c43d38')}
    ${glow(420, 330, 170, '#ffe3a6', 0.75)}
    ${rect(40, 450, 820, 260, '#a65f4a', 60)}${rect(90, 420, 330, 200, '#bd7257', 44)}${rect(480, 420, 330, 200, '#bd7257', 44)}
    ${rect(180, 470, 130, 120, '#f0cd84', 26)}${rect(620, 470, 130, 120, '#7fa39a', 26)}`],
  // fan's bedroom, 11 pm
  'fans-01': [wall('#25204d', '#4a2a63'), `
    ${rect(60, 60, 780, 12, '#ff7eb0', 6)}${glow(450, 70, 300, '#ff5f9e', 0.4)}
    ${many(6, (i) => rect(80 + (i % 3) * 110, 120 + Math.floor(i / 3) * 150, 92, 130, ['#e06a92', '#5f7fd6', '#f2b45a', '#7b5bc0', '#d95c5c', '#4ea3a8'][i], 6))}
    ${rect(520, 130, 310, 200, '#16122e', 16)}${rect(536, 146, 278, 168, '#6fb6ff', 8)}${rect(556, 170, 120, 16, '#fff', 8, 0.8)}${rect(556, 204, 220, 12, '#fff', 6, 0.6)}${glow(670, 230, 190, '#66b5ff', 0.5)}
    ${many(14, (i) => dot(40 + i * 64, 400 + Math.sin(i) * 22, 11, '#ffd89a', 0.95))}
    ${rect(0, 560, 900, 340, '#2c1f4d')}${rect(0, 545, 900, 22, '#7b5bc0')}`],
  // shared flat, kitchen side
  'flat-01': [wall('#a9c8c0', '#7aa39c'), `
    ${rect(60, 60, 260, 270, '#f3f0dc', 10)}${rect(76, 76, 228, 238, '#a8d4ee', 6)}${rect(184, 76, 12, 238, '#f3f0dc')}${glow(200, 180, 190, '#fff4cf', 0.7)}
    ${rect(610, 70, 230, 620, '#eef1ee', 20)}${rect(610, 290, 230, 8, '#b9c6c0')}${rect(632, 170, 12, 90, '#94a59e', 6)}${rect(632, 330, 12, 120, '#94a59e', 6)}
    ${rect(690, 120, 60, 60, '#f7d774', 4)}${rect(762, 150, 50, 50, '#f29a86', 4)}${rect(700, 200, 54, 54, '#9ccbe8', 4)}
    ${rect(360, 140, 210, 16, '#8b5e44', 6)}${rect(380, 82, 34, 58, '#d8463f', 6)}${rect(424, 96, 40, 44, '#f2b45a', 8)}${rect(476, 74, 28, 66, '#34756f', 6)}
    ${rect(0, 470, 610, 26, '#e9d3b2')}${rect(0, 496, 900, 404, '#4f7d77')}${plant(500, 440, 0.95)}`],
  // old housing estate, late afternoon
  'neighbors-01': [wall('#f3cf94', '#d9a071'), `
    ${rect(60, 0, 780, 560, '#dcb48b')}
    ${many(12, (i) => { const x = 100 + (i % 4) * 185, y = 40 + Math.floor(i / 4) * 165; return rect(x, y, 130, 100, '#6c8794', 6) + rect(x + 8, y + 8, 52, 84, i % 3 ? '#a9c4cb' : '#ffe0a0', 3) + rect(x - 8, y + 104, 146, 14, '#a8745a', 3) })}
    ${rect(0, 520, 900, 380, '#8a6a55')}
    ${rect(560, 400, 300, 260, '#7a4b3a', 8)}${many(9, (i) => rect(576 + (i % 3) * 94, 414 + Math.floor(i / 3) * 80, 80, 66, ['#d9a566', '#c98b52', '#e3b97d'][i % 3], 4))}
    ${many(9, (i) => dot(20 + (i % 3) * 80, 120 + i * 48, 92, ['#5d8f5a', '#7bab63', '#477a52'][i % 3], 0.95))}
    ${glow(700, 110, 230, '#fff0b8', 0.65)}`],
  // office pantry over Shanghai
  'office-01': [wall('#b9cadb', '#8ea6bf'), `
    ${rect(0, 50, 900, 400, '#dceaf5')}
    ${many(13, (i) => rect(i * 72, 450 - (110 + (i * 97) % 220), 60, 110 + (i * 97) % 220, ['#8fa9c4', '#a7bdd3', '#7a96b4'][i % 3], 4))}
    ${dot(620, 190, 30, '#d98fa0')}${rect(614, 90, 12, 360, '#c17f92')}${dot(620, 300, 44, '#d98fa0')}
    ${many(4, (i) => rect(i * 296 - 6, 40, 14, 420, '#5b6f86'))}${rect(0, 40, 900, 16, '#5b6f86')}
    ${glow(250, 160, 220, '#ffffff', 0.7)}
    ${rect(0, 460, 900, 30, '#e8d5bd')}${rect(0, 490, 900, 410, '#50647b')}
    ${rect(690, 320, 130, 144, '#2f3b4c', 14)}${rect(712, 344, 86, 40, '#7fd0c4', 6)}${plant(110, 430, 1.1)}`],
  // short-drama set
  'set-01': [wall('#23263a', '#3f3444'), `
    ${rect(250, 120, 400, 340, '#8c4a4e', 6)}${rect(290, 160, 150, 200, '#c99', 4, 0.5)}${rect(470, 160, 140, 300, '#6d3338', 4)}
    <path d="M150 150 L520 700 L40 700 Z" fill="#ffe6b0" opacity=".28"/><path d="M760 150 L860 700 L400 700 Z" fill="#ffe6b0" opacity=".28"/>
    ${rect(60, 70, 180, 130, '#fff3d6', 12)}${glow(150, 135, 170, '#ffdf9c', 0.85)}${rect(670, 70, 180, 130, '#fff3d6', 12)}${glow(760, 135, 170, '#ffdf9c', 0.85)}
    ${rect(144, 200, 12, 500, '#11131f')}${rect(754, 200, 12, 500, '#11131f')}
    ${rect(0, 20, 900, 14, '#11131f')}${many(5, (i) => dot(130 + i * 160, 44, 20, i % 2 ? '#7fa6e0' : '#ffd08a'))}
    ${rect(0, 580, 900, 320, '#2a2331')}`],
  // dorm 302, night
  'uni-01': [wall('#5f7fae', '#46608c'), `
    ${rect(330, 60, 240, 280, '#dfe9f2', 10)}${rect(346, 76, 208, 248, '#25365f', 6)}${dot(490, 130, 26, '#ffeeb8')}${rect(444, 76, 12, 248, '#dfe9f2')}
    ${rect(0, 190, 290, 26, '#c9935f', 6)}${rect(0, 130, 280, 66, '#8fb6d9', 20)}${rect(270, 60, 18, 800, '#c9935f')}${rect(0, 420, 270, 22, '#c9935f')}
    ${rect(610, 190, 290, 26, '#c9935f', 6)}${rect(620, 130, 280, 66, '#e79a7d', 20)}${rect(612, 60, 18, 800, '#c9935f')}${rect(630, 420, 270, 22, '#c9935f')}
    ${many(7, (i) => rect(20 + i * 34, 330 + (i % 3) * 10, 26, 90 - (i % 3) * 10, ['#d8463f', '#f2b45a', '#2c6e72', '#efe6d8'][i % 4], 3))}
    ${many(6, (i) => rect(660 + i * 34, 335 + (i % 2) * 12, 26, 85 - (i % 2) * 12, ['#f2b45a', '#efe6d8', '#7b5bc0'][i % 3], 3))}
    ${glow(140, 480, 160, '#ffdca0', 0.7)}${glow(770, 480, 160, '#ffdca0', 0.7)}
    ${rect(0, 570, 900, 330, '#33466a')}`],
}

export const sceneSvg = (id, blur = 9) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" width="${W}" height="${W}">
  <defs>${SCENES[id][0]}<filter id="glow" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="55"/></filter><filter id="soft" x="-.1" y="-.1" width="1.2" height="1.2"><feGaussianBlur stdDeviation="${blur}"/></filter></defs>
  <rect width="${W}" height="${W}" fill="url(#wall)"/><g filter="url(#soft)"><rect x="-50" y="-50" width="1000" height="1000" fill="url(#wall)"/>${SCENES[id][1]}</g></svg>`
