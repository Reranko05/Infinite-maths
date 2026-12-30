// Paint at a low resolution, then let CSS scale up the pixel grid.
// A repeatable seed keeps the scenery still between redraws.
function drawLandscape() {
  const canvas = document.querySelector('#landscape');
  const scale = Math.max(2, Math.round(canvas.clientHeight / 235));
  const width = canvas.width = Math.round(canvas.clientWidth / scale);
  const height = canvas.height = Math.round(canvas.clientHeight / scale);
  const ctx = canvas.getContext('2d');
  const ground = Math.round(height * .88);
  let seed = 512;
  function random(limit) {
    seed = (seed * 16807) % 2147483647;
    return Math.floor(seed / 2147483647 * limit);
  }
  function box(x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function oval(x, y, rx, ry, fill) {
    for (let row = -ry; row <= ry; row++) {
      const half = Math.round(rx * Math.sqrt(1 - (row / ry) ** 2));
      box(x - half, y + row, half * 2 + 1, 1, fill);
    }
  }
  function cloud(x, y, size) {
    const parts = [[0, 0, 9], [10, -5, 12], [23, -5, 8], [29, -2, 6], [36, 1, 4]];
    for (const [dy, color] of [[3, '#a8e3ff'], [1, '#d6f5ff'], [0, '#fffff6']]) {
      for (const [dx, top, radius] of parts) {
        const r = Math.round(radius * size);
        oval(x + dx * size, y + top * size + dy, r, Math.round(r * .84), color);
      }
    }
    box(x - 12 * size, y + 4 * size, Math.round(57 * size), 2, '#fffef4');
    box(x - 5 * size, y + 8 * size, Math.round(33 * size), 2, '#d6f5ff');
  }
  cloud(width * .035, height * .23, 1.1);
  cloud(width * .83, height * .19, .86);
  cloud(width * .65, height * .36, 1.4);
  cloud(-16, height * .41, .8);
  cloud(width * .24, height * .32, .65);
  cloud(width * .94, height * .36, 1.1);
  for (let i = 0; i < width; i += 25) cloud(i, height * .61 - random(9), 1 + random(10) / 10);

  function hill(x, y, radius, high, light, shade) {
    const span = Math.round(radius);
    for (let dx = -span; dx <= span; dx++) {
      const top = Math.round(y + high * (1 - Math.sqrt(1 - (dx / span) ** 2)));
      const edge = dx > span * .25 ? Math.floor((dx - span * .25) * 1.3) : 0;
      box(x + dx, top, 1, height - top, light);
      box(x + dx, top + 3 + edge, 1, height - top, shade);
    }
  }
  for (let x = -10; x < width + 36; x += 22) {
    hill(x, height * .52 - random(25), random(18) + 19, 55, '#a4e5f4', '#87d6ef');
  }
  for (let x = -20; x < width + 50; x += 40) {
    hill(x, height * .61 - random(24), 33 + random(25), 53, '#82ddde', '#5bc8d4');
  }
  for (let x = -10; x < width + 40; x += 42) {
    hill(x, height * .71 - random(17), 48 + random(24), 46, '#72dbaf', '#45c598');
  }
  for (let x = 0; x < width; x++) {
    const top = Math.floor(height * .75 + 5 * Math.sin(x / 24));
    box(x, top, 1, height - top, '#afea68');
    box(x, top + 3, 1, height - top, '#87da64');
    if (random(4) === 1) box(x, top + random(15), 2, 1, '#caf475');
  }

  function leaves(x, y, size) {
    const r = Math.round(size);
    oval(x, y, r + 1, r + 1, '#247b71');
    oval(x, y, r, r, '#36ad67');
    oval(x - 1, y - 2, r - 1, r - 2, '#72d84d');
    oval(x - 2, y - r / 2, r - 3, Math.floor(r / 2), '#a2eb51');
    for (let i = 0; i < r; i++) {
      const dx = random(r) - r / 2;
      box(x + dx, y - random(r - 2), random(3) + 1, 1, '#c5f760');
      box(x - dx, y + random(r - 2), 2, 1, '#53c14e');
    }
  }
  function tree(x, y) {
    box(x - 5, y, 12, 52, '#51405a');
    box(x - 4, y, 9, 52, '#995239');
    box(x - 3, y, 3, 52, '#d37a3a');
    for (let i = 0; i < 11; i++) {
      box(x + i, y + 34 - i, 6, 4, '#724039');
      box(x + i, y + 33 - i, 4, 2, '#d37a3a');
    }
    for (const [dx, dy, r] of [[-13, 7, 16], [13, 10, 15], [0, 11, 16],
      [19, 1, 9], [-14, -5, 13], [8, -6, 14], [-2, -14, 12]]) leaves(x + dx, y + dy, r);
  }
  if (width > 245) {
    tree(2, ground - 48);
    tree(width - 4, ground - 47);
  }
  for (let x = -3; x < width + 10; x += 9) leaves(x, ground - random(5), 6 + random(6));

  // Grassy platform and cutaway dirt.
  box(0, ground, width, height - ground, '#9a5138');
  for (let i = 0; i < width * 1.6; i++) {
    const x = random(width);
    const y = ground + random(height - ground);
    box(x, y, random(4) + 1, 2, ['#d78243', '#b86538', '#793f39'][random(3)]);
  }
  for (let x = 0; x < width; x += 3) {
    const depth = 7 + random(5);
    box(x, ground, 3, depth + 2, '#633d42');
    box(x, ground, 3, depth, '#277451');
    box(x, ground, 3, depth - 2, '#55b834');
    box(x, ground, 3, 3 + random(3), '#94de36');
    box(x, ground, 3, 1 + random(2), '#def751');
    if (random(3) === 1) {
      box(x, ground - 2, 1, 2, '#9de43f');
      box(x + 1, ground - 1, 2, 1, '#adf441');
    }
  }
  function flower(x, size, color) {
    box(x, ground - size, 1, size, '#23664d');
    box(x - 2, ground - 3, 2, 2, '#2a8b46');
    box(x + 1, ground - 4, 2, 1, '#74cf34');
    box(x - 1, ground - size - 2, 3, 5, color);
    box(x - 2, ground - size - 1, 5, 3, color);
    box(x, ground - size, 1, 1, '#ff9820');
  }
  for (const [i, x] of [.025, .052, .083, .295, .33, .67, .717, .92, .957, .98].entries()) {
    flower(width * x, 5 + random(6), ['#fffef6', '#ffcc32', '#ff8190'][i % 3]);
  }
}

drawLandscape();
new ResizeObserver(drawLandscape).observe(document.querySelector('#landscape'));
