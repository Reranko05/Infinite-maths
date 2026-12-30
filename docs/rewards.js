import { paint } from './assets/art.js';

const $ = id => document.getElementById(id);

function sprite(name, x, y, size, frames, duration, delay = 0) {
  const canvas = document.createElement('canvas');
  paint(canvas, name);
  canvas.className = 'burst';
  Object.assign(canvas.style, { left: x - size / 2 + 'px', top: y - size / 2 + 'px', width: size + 'px' });
  document.body.append(canvas);
  const flight = canvas.animate(frames, { duration, delay, fill: 'both' });
  flight.onfinish = flight.oncancel = () => canvas.remove();
}

export function celebrate(milestone, best = false) {
  if (!Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!best) {
    const from = $('answer').getBoundingClientRect();
    const to = $('score').previousElementSibling.getBoundingClientRect();
    const dx = to.left - from.right;
    const dy = to.top - from.top;
    sprite('coin', from.right + 12, from.top + 12, 26, [
      { transform: 'scale(.4)' },
      { transform: 'translate(24px,-50px) scale(1.3)', offset: .3 },
      { transform: `translate(${dx}px,${dy}px) scaleX(.5)`, opacity: .5 },
    ], 480);
    $('streak').parentElement.animate([
      { transform: 'scale(1)' }, { transform: 'scale(1.16)', color: '#b73f14' }, { transform: 'scale(1)' },
    ], 360);
    $('score').parentElement.animate([{ transform: 'scale(1.2)' }, { transform: 'scale(1)' }],
      { duration: 220, delay: 440 });
  }
  $('guide').animate([
    { transform: 'scale(1.08,.92)' }, { transform: 'translateY(-22%) rotate(-7deg)' },
    { transform: 'translateY(0)' },
  ], 410);
  if (!milestone && !best) return;

  // Keep the middle free so the next question is immediately playable.
  const panel = $(best ? 'results' : 'game').getBoundingClientRect();
  for (const side of [-1, 1]) {
    const narrow = panel.left < 85;
    const x = side === -1 ? panel.left : panel.right;
    const y = panel.top + (narrow ? 10 : 55);
    for (let i = 0; i < 14; i++) {
      const outward = side * (narrow ? -Math.random() * 45 : 10 + Math.random() * 95);
      const peak = -50 - Math.random() * 125;
      sprite(['spark', 'coin', 'heart'][i % 3], x, y, 12 + i % 4 * 3, [
        { transform: 'scale(.2)', opacity: 0 },
        { transform: `translate(${outward / 2}px,${peak}px) rotate(100deg)`, opacity: 1, offset: .4 },
        { transform: `translate(${outward}px,100px) rotate(270deg)`, opacity: 0 },
      ], 800 + Math.random() * 360, i * 22);
    }
  }
}
