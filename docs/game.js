import { paint } from './assets/art.js';
import { badges, difficulties, level, matchesAnswer, newProgress, operations, record, session, symbols } from './maths.js';

const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const answer = $('answer');
const key = 'infinite-maths-v2';
let player = newProgress();
let difficulty = 'medium';
let mode = 'mixed';
let sound = true;
let duration = 0;
let playing = false;
let nextQuestion;
let current;
let streak;
let tries;
let wins;
let seconds;
let deadline;
let timer;
let audio;

function restore() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (!data) return;
    const saved = data.player;
    const valid = n => Number.isSafeInteger(n) && n >= 0;
    if (valid(saved?.coins) && valid(saved.best) && Array.isArray(saved.mastered) &&
        saved.mastered.every(op => operations.includes(op))) player = saved;
    sound = data.sound !== false;
    if ([0, 15, 30, 60].includes(data.duration)) duration = data.duration;
  } catch {
    // Storage may be blocked or contain unreadable data. Play in memory.
  }
}

function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ player, sound, duration }));
  } catch {
    // A full or disabled storage area should never interrupt a question.
  }
}

function beep(frequency) {
  if (!sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = 'triangle';
    oscillator.connect(gain).connect(audio.destination);
    gain.gain.setValueAtTime(.12, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .18);
    oscillator.start();
    oscillator.stop(audio.currentTime + .19);
  } catch {
    // Sound is optional.
  }
}

function showSound() {
  $('sound').setAttribute('aria-pressed', sound);
  paint($('sound').firstElementChild, sound ? 'sound' : 'mute');
}

$('sound').onclick = () => {
  sound = !sound;
  showSound();
  beep(620);
  save();
  if (timer) answer.focus();
};

function choices(group, select) {
  const buttons = document.querySelectorAll('[data-' + group + ']');
  for (const button of buttons) {
    button.onclick = () => {
      for (const other of buttons) other.setAttribute('aria-pressed', other === button);
      select(button.dataset[group]);
      beep(520);
    };
  }
}

choices('difficulty', value => {
  difficulty = value;
  paint($('guide'), { easy: 'dino', medium: 'purpleDino', hard: 'orangeDino' }[value]);
});
choices('mode', value => { mode = value; });

function modal(heading, label, onAccept, canLeave = false) {
  $('heading').textContent = heading;
  $('details').replaceChildren();
  $('leave').hidden = !canLeave;
  $('accept').textContent = label;
  $('accept').onclick = () => {
    dialog.close();
    onAccept?.();
  };
  dialog.showModal();
  $('accept').focus();
}

function line(text, parent = $('details')) {
  const p = document.createElement('p');
  p.textContent = text;
  parent.append(p);
  return p;
}

$('settings').onclick = () => {
  modal('Game settings', 'Done');
  const label = document.createElement('label');
  label.textContent = 'Time per question';
  const select = document.createElement('select');
  for (const value of [0, 15, 30, 60]) {
    select.add(new Option(value ? value + ' seconds' : 'Auto (by difficulty)', value));
  }
  select.value = duration;
  select.onchange = () => {
    duration = Number(select.value);
    save();
  };
  label.append(select);
  $('details').append(label);
  for (const [name, { seconds, step }] of Object.entries(difficulties)) {
    const title = name[0].toUpperCase() + name.slice(1);
    line(title + ' gives you ' + seconds + ' seconds on Auto. Level up every ' + step + ' correct answers.');
  }
  line('We’ll try to go fullscreen. Leaving the game pauses play and swaps the question.');
  line('Coins and badges are shared across all three modes in this browser.');
};

$('badges').onclick = () => {
  modal('Your badges', 'Back to game');
  line(player.coins + (player.coins === 1 ? ' coin' : ' coins') + ' · Best streak ' + player.best);
  for (const badge of badges) {
    const row = document.createElement('div');
    const earned = badge.earned(player);
    row.className = 'badge' + (earned ? ' earned' : '');
    const icon = document.createElement('canvas');
    paint(icon, badge.sprite);
    row.append(icon);
    const text = document.createElement('div');
    line(badge.name, text);
    line(badge.goal, text);
    row.append(text);
    line(earned ? 'Won!' : 'Locked', row);
    $('details').append(row);
  }
};

function stats() {
  $('level').textContent = symbols[current.op] + ' Level ' + level(difficulty, wins);
  $('score').textContent = player.coins;
  $('streak').textContent = streak;
}

function tick() {
  const left = Math.max(0, deadline - performance.now());
  $('time').textContent = Math.ceil(left / 1000) + 's';
  $('bar').style.width = (left / (seconds * 10)) + '%';
  $('bar').classList.toggle('urgent', left <= 5000);
  if (left === 0) finishQuestion(true);
}

function stopTimer() {
  clearInterval(timer);
  timer = undefined;
}

function ask() {
  current = nextQuestion(wins);
  stats();
  $('problem').hidden = false;
  $('feedback').hidden = $('next').hidden = true;
  $('bubble').textContent = 'You got this!';
  $('question').textContent = expression() + ' =';
  $('question').classList.toggle('long', expression().length > 11);
  answer.classList.toggle('long', String(current.answer).length > 6);
  answer.value = '';
  answer.focus();
  seconds = duration || difficulties[difficulty].seconds;
  deadline = performance.now() + seconds * 1000;
  timer = setInterval(tick, 100);
  tick();
}

function expression() {
  return [current.left, symbols[current.op], current.right].join(' ');
}

function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 12; i++) {
    const coin = document.createElement('canvas');
    paint(coin, 'coin');
    coin.className = 'burst';
    coin.style.left = (5 + i * 8) + '%';
    $('game').append(coin);
    coin.animate([
      { transform: 'translateY(0)', opacity: 0 },
      { transform: 'translateY(-65px)', opacity: 1, offset: .4 },
      { transform: 'translateY(40px)', opacity: 0 },
    ], { duration: 900, delay: (i % 3) * 100, fill: 'both' }).onfinish = () => coin.remove();
  }
}

function finishQuestion(expired) {
  if (!timer) return;
  stopTimer();
  const correct = !expired && matchesAnswer(answer.value, current.answer);
  const result = record(player, current.op, correct, streak);
  const before = level(difficulty, wins);
  tries++;
  if (correct) wins++;
  streak = result.streak;
  save();
  stats();
  beep(correct ? 880 : 255);
  $('problem').hidden = true;
  $('bubble').textContent = correct ? 'Woohoo!' : 'Keep going!';
  const feedback = $('feedback');
  feedback.hidden = false;
  feedback.replaceChildren();
  feedback.classList.toggle('correct', correct);
  line(correct ? 'Correct! +1 coin' : expired ? 'Time’s up!' : 'Good try!', feedback);
  const solution = expression() + ' = ' + current.answer;
  line(solution, feedback).classList.toggle('long', solution.length > 15);
  const newLevel = level(difficulty, wins);
  if (newLevel > before) line('Level ' + newLevel + ' unlocked!', feedback);
  if (newLevel > before || result.unlocked.length) celebrate();
  for (const badge of result.unlocked) {
    const announcement = line('Badge won! ' + badge.name, feedback);
    const icon = document.createElement('canvas');
    paint(icon, badge.sprite);
    announcement.prepend(icon);
  }
  $('next').hidden = false;
  $('next').focus();
}

answer.oninput = () => { answer.value = answer.value.replace(/[^0-9]/g, ''); };
$('problem').onsubmit = event => {
  event.preventDefault();
  if (answer.value !== '') finishQuestion(performance.now() >= deadline);
};
$('next').onclick = ask;

function focusGame() {
  if (!document.fullscreenElement && document.fullscreenEnabled) {
    document.documentElement.requestFullscreen().catch(() => {
      // Visibility and focus handling also work outside fullscreen.
    });
  }
}

function setPlaying(active) {
  playing = active;
  $('game').hidden = $('pause').hidden = !active;
  $('home').hidden = $('badges').hidden = $('settings').hidden = active;
  document.body.classList.toggle('playing', active);
}

$('start').onclick = () => {
  beep(660);
  focusGame();
  setPlaying(true);
  streak = tries = wins = 0;
  nextQuestion = session(difficulty, mode);
  ask();
};

function pause(away) {
  if (!playing || dialog.open) return;
  const interrupted = Boolean(timer);
  stopTimer();
  $('game').hidden = true;
  $('bubble').textContent = 'Break time!';
  modal(away ? 'Back to maths!' : 'Game paused', 'Resume', () => {
    focusGame();
    $('game').hidden = false;
    if (interrupted) ask();
    else {
      $('bubble').textContent = 'Keep going!';
      $('next').focus();
    }
  }, true);
  line(wins + ' correct out of ' + tries + ' · ' + streak + ' in a row');
  if (interrupted) line('You’ll get a new question when you resume.');
}

$('pause').onclick = () => pause(false);
window.addEventListener('blur', () => pause(true));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause(true);
});
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) pause(true);
});
dialog.oncancel = event => {
  if (playing) event.preventDefault();
};

$('leave').onclick = () => {
  dialog.close();
  setPlaying(false);
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  $('bubble').textContent = "Let's go!";
  modal('Great practice!', 'Back to menu', () => $('start').focus());
  line(wins + ' correct out of ' + tries + ' · Level ' + level(difficulty, wins));
  line('You earned ' + wins + (wins === 1 ? ' coin!' : ' coins!'));
};

restore();
showSound();
