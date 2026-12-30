// Original pixel art. Each character in a sprite is one pixel.
const colors = {
  '#': '#192b4b', w: '#fffdf1', y: '#ffda39', l: '#fff78b', o: '#fb982a',
  r: '#ed4a42', b: '#a12e40', g: '#72e555', h: '#c1ff76', t: '#32b96b',
  d: '#128076', c: '#ff9380', a: '#ab582c', u: '#6a3440', s: '#baebfb',
  p: '#af89ff', m: '#8059cf', v: '#643f97', n: '#e5c5ff',
};

const dino = [
  '              ##########',
  '             #hhhhhhhhgg##',
  '          ###hhggggggggggg#',
  '         #oo#hgggggggggggg#',
  '         #o#hggggg##gggggg##',
  '         ##tgggggg#w#ggggggg###',
  '        #o#tgggggg###gggggggggg#',
  '        #o#tgggggg###ggggggg#g##',
  '         ##tgggcccggggggggggggg#',
  '          #tggggggggg#ggggggggg#',
  '         ##ttggggggggg#########',
  '        #oo#ttggggggggwwwwwww#',
  '        #oo##ttgggggggwwwwww#',
  '         ##rr###############',
  '       ##rrb#rrrrrrrrrrr#',
  '      #rrrb#brrrrrrrrrrb#',
  '  ## #rrbb#g#bbbbbbbbbb#',
  ' #hg#####hggg##########',
  ' #hgtttthggggggtgggwww#',
  ' #tgggghgggggggtgggg#w#',
  ' #ttgggggggggggt####ww#',
  '  #ttgggggggggggggwww#',
  '   ##ttgggggttgggwww#',
  '     ##ttttttttttww#',
  '       ###ttt######',
  '         #ggg# #ggg#',
  '        #tgggg##tggg#',
  '        ####### #####',
];

const purpleDino = dino.map(row => row.replace(/[ghtd]/g,
  key => ({ g: 'p', h: 'n', t: 'm', d: 'v' })[key]));

const orangeDino = dino.map(row => row.replace(/[ghtd]/g,
  key => ({ g: 'o', h: 'y', t: 'a', d: 'u' })[key]));

const sprites = {
  orangeDino,
  orange: orangeDino.slice(0, 16).map(row => row.slice(8)),
  purpleDino,
  dino,
  green: dino.slice(0, 16).map(row => row.slice(8)),
  violet: purpleDino.slice(0, 16).map(row => row.slice(8)),
  chest: [
    '    #####################',
    '  ##lyyylyooooooooooylyyy##',
    ' #lyooooyyaaaaaaaaaayyooyyy#',
    ' #yoyyyoyyrrrrrrrrrryyooyyo#',
    '#lyoaaaooyaaaaaaaaaayyooaayo#',
    '#lyoaaaooyaaaaaaaaaayyooaayo#',
    '#yoooouooyuuuuuuuuuuyyoouoyo#',
    '#yoaaaaoyy##########yyoaaoyo#',
    '#lllllllll#lyyyyyyo#llllllly#',
    '#yyyyyyyyy#lyy##yyo#yyyyyyyo#',
    '###########ly####yo##########',
    '#yoooooooo#lyy##yyo#oooooooy#',
    '#yo#aaaaaa#yyy##yyo#aaaaa#yo#',
    '#yo#uuuuuu#oooooooouuuuuu#yo#',
    '#yo#aaaaaaa########aaaaaa#yo#',
    '#yo#aaaaaaaaaaaaaaaaaaaaa#yo#',
    '#lyyy##uuuuuuuuuuuuuuu##yyyo#',
    '#yyyyyyyyyyyyyyyyyyyyyyyyyyo#',
    ' #ooooooooooooooooooooooooo#',
    '  #########################',
  ],
  coin: [
    '   ######', '  #lyyyyo#', ' #lyyyyyyo#', '#lyyoooyyyo#',
    '#lyyolyoyyo#', '#lyyolyoyyo#', '#lyyolyoyyo#', '#lyyolyoyyo#',
    '#yyyolyoyyo#', '#oyyoooyyyo#', ' #oyyyyyyo#', '  #oooooo#', '   ######',
  ],
  cup: [
    '   ##########', '###lyyyyyyyyo###', '#y#lyyyyyyyyo#y#',
    '#y#lyyyyyyyyo#y#', '#o#lyyyyyyyyo#o#', ' ##yyyyyyyyyo##',
    '   #oyyyyyyo#', '    #oooooo#', '     ##yy##', '      #yo#',
    '     ##yo##', '    #lyyyyo#', '   ##########', '   #aooyoooa#',
    '   ##########',
  ],
  sound: [
    '       ##', '      ###   #', '     ####    #', '######### #   #',
    '#########  #  #', '#########  #  #', '#########  #  #',
    '#########  #  #', '######### #   #', '     ####    #', '      ###   #', '       ##',
  ],
  mute: [
    '       ##', '      ###', '     ####', '#########  #   #',
    '#########   # #', '#########    #', '#########    #',
    '#########   # #', '#########  #   #', '     ####', '      ###', '       ##',
  ],
  gear: [
    '      ####', '     ######', '  ## ###### ##', ' ##############',
    '  ############', '  #####  #####', '######    ######', '#####      #####',
    '#####      #####', '######    ######', '  #####  #####', '  ############',
    ' ##############', '  ## ###### ##', '     ######', '      ####',
  ],
  spark: ['   y', '   y', '  yly', 'yylwlyy', '  yly', '   y', '   y'],
  play: ['##','###','#####','#######','########','#######','#####','###','##'],
  pause: Array(10).fill('####  ####'),
  heart: [
    '  ###   ###', ' #rrr# #rrr#', '#rwwrr#rrrrr#', '#rwrrrrrrrrr#',
    '#rrrrrrrrrrr#', '#brrrrrrrrrb#', ' #brrrrrrrb#', '  #brrrrrb#',
    '   #brrrb#', '    #brb#', '     #b#', '      #',
  ],
};

export function paint(canvas, name) {
  const rows = sprites[name];
  canvas.width = Math.max(...rows.map(row => row.length));
  canvas.height = rows.length;
  const ctx = canvas.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((key, x) => {
    if (!colors[key]) return;
    ctx.fillStyle = colors[key];
    ctx.fillRect(x, y, 1, 1);
  }));
}

// Hand-letter the wordmark at twice the sprite resolution for half-step borders.
function title(canvas) {
  const letters = {
    I: ['111111','111111','001100','001100','001100','001100','001100','111111','111111'],
    n: ['','','110110','111111','110011','110011','110011','110011','110011'],
    f: ['001111','011111','011','11111','11111','011','011','011','011'],
    i: ['11','','11','11','11','11','11','11','11'],
    t: ['011','011','11111','11111','011','011','011','01111','00111'],
    e: ['','','011110','111111','110011','111111','110000','111111','011110'],
    M: ['11000011','11100111','11111111','11111111','11011011','11000011','11000011','11000011','11000011'],
    a: ['','','011110','011111','000011','011111','110011','111111','011111'],
    h: ['11','11','110110','111111','110011','110011','110011','110011','110011'],
    s: ['','','011111','111111','110000','011110','000011','111111','111110'],
  };
  const points = [];
  let left = 3;
  let gold = false;
  for (const char of 'Infinite Maths') {
    if (char === ' ') {
      left += 6;
      gold = true;
      continue;
    }
    const rows = letters[char];
    rows.forEach((row, y) => [...row].forEach((v, x) => {
      if (v === '1') points.push([left + x * 2, 3 + y * 2, gold]);
    }));
    left += (Math.max(...rows.map(row => row.length)) + 1) * 2;
  }
  canvas.width = left + 1;
  canvas.height = 27;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = colors['#'];
  ctx.fillRect(0, 8, 5, 10);
  for (const [pad, offset, ink] of [[3, 3, '#192b4b'], [3, 0, '#192b4b'], [0, 1, '#5477a5'], [0, 0, null]]) {
    for (const [x, y, gold] of points) {
      ctx.fillStyle = ink || (gold ? (y >= 17 ? '#ffae26' : '#ffda38') : (y >= 17 ? '#bde9ff' : '#fffef8'));
      ctx.fillRect(x - pad, y - pad + offset, 2 + pad * 2, 2 + pad * 2);
    }
  }
}

document.querySelectorAll('[data-sprite]').forEach(canvas => paint(canvas, canvas.dataset.sprite));
title(document.querySelector('#title'));
