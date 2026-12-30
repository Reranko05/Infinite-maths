import { paint } from './assets/art.js';
import { badges, difficulties, level, session, symbols } from './maths.js';
import { leaderboard, loadPlayers, newPlayers, newRun, submit } from './runs.js';

const $ = id => document.getElementById(id);
const dialog = $('popup');
const answer = $('answer');
const key = 'infinite-maths-v2';
const avatars = ['green', 'violet', 'orange'];
let players = newPlayers();
let active = 0;
let run;
let difficulty = 'medium';
let mode = 'mixed';
let sound = true;
let duration = 0;
let playing = false;
let nextQuestion;
let current;
let deadline;
let timer;
let audio;

function restore() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (!data) return;
    players = loadPlayers(data);
    if (Number.isInteger(data.active) && players[data.active]) active = data.active;
    sound = data.sound !== false;
    if ([0, 15, 30, 60].includes(data.duration)) duration = data.duration;
  } catch {
    // Storage may be blocked or contain unreadable data. Play in memory.
  }
}

function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ players, active, sound, duration }));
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
  line('One wrong answer or timeout ends the run. Try again from level 1.');
  line('Each player keeps their coins, badges and best scores in this browser.');
};

$('badges').onclick = () => {
  const player = players[active];
  modal(player.name + ' · Badges', 'Back to menu');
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

function showPlayer() {
  const name = players[active].name;
  $('name').textContent = name;
  $('switch').setAttribute('aria-label', 'Switch player, currently ' + name);
  paint($('switch').querySelector('canvas'), avatars[active]);
}

$('switch').onclick = () => {
  const slots = $('slots');
  const nickname = $('nickname');
  let selected;
  function choose(id) {
    selected = id;
    nickname.value = players[id].name;
    nickname.setCustomValidity('');
    [...slots.children].forEach((button, index) => button.setAttribute('aria-pressed', id === index));
  }
  slots.replaceChildren();
  players.forEach((player, id) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tile';
    const icon = document.createElement('canvas');
    paint(icon, avatars[id]);
    button.append(icon, player.name);
    button.onclick = () => choose(id);
    slots.append(button);
  });
  choose(active);
  nickname.oninput = () => nickname.setCustomValidity('');
  $('selectPlayer').onsubmit = event => {
    event.preventDefault();
    const name = nickname.value.trim();
    const taken = players.some((p, i) => i !== selected && p.name.toLowerCase() === name.toLowerCase());
    if (!name || taken) {
      nickname.setCustomValidity(taken ? 'Choose a different nickname.' : 'Enter a nickname.');
      nickname.reportValidity();
      return;
    }
    active = selected;
    players[active].name = name;
    save();
    showPlayer();
    $('profiles').close();
  };
  $('profiles').showModal();
  slots.children[active].focus();
};
$('cancel').onclick = () => $('profiles').close();

function capitalise(word) {
  return word[0].toUpperCase() + word.slice(1);
}

function drawBoard(container, filter) {
  container.replaceChildren();
  for (const { id, name, best, rank } of leaderboard(players, filter)) {
    const row = document.createElement('div');
    row.className = 'ranking' + (id === active ? ' current' : '');
    const icon = document.createElement('canvas');
    paint(icon, avatars[id]);
    const label = document.createElement('div');
    const detail = best
      ? [capitalise(best.difficulty), capitalise(best.mode), best.seconds + 's'].join(' · ')
      : 'No runs yet';
    line(name, label);
    line(detail, label);
    row.append(rank ? '#' + rank : '–', icon, label);
    line(best ? String(best.score) : '–', row);
    container.append(row);
  }
}

$('board').onclick = () => {
  modal('Leaderboard', 'Back to menu');
  const filters = document.createElement('div');
  const list = document.createElement('div');
  filters.className = 'filters';
  $('details').append(filters, list);
  for (const filter of ['all', ...Object.keys(difficulties)]) {
    const button = document.createElement('button');
    button.className = 'tile';
    button.textContent = capitalise(filter);
    button.onclick = () => {
      for (const other of filters.children) other.setAttribute('aria-pressed', button === other);
      drawBoard(list, filter);
    };
    filters.append(button);
  }
  filters.firstElementChild.click();
  line('Best runs in this browser · 1 point per correct answer');
};

function stats() {
  $('level').textContent = symbols[current.op] + ' Level ' + level(difficulty, run.score);
  $('score').textContent = players[active].coins;
  $('streak').textContent = run.score;
}

function tick() {
  const left = Math.max(0, deadline - performance.now());
  $('time').textContent = Math.ceil(left / 1000) + 's';
  $('bar').style.width = (left / (run.seconds * 10)) + '%';
  $('bar').classList.toggle('urgent', left <= 5000);
  if (left === 0) finishQuestion(true);
}

function stopTimer() {
  clearInterval(timer);
  timer = undefined;
}

function ask() {
  current = nextQuestion(run.score);
  stats();
  $('problem').hidden = false;
  $('feedback').hidden = $('next').hidden = true;
  $('bubble').textContent = 'You got this!';
  $('question').textContent = expression() + ' =';
  $('question').classList.toggle('long', expression().length > 11);
  answer.classList.toggle('long', String(current.answer).length > 6);
  answer.value = '';
  answer.focus();
  deadline = performance.now() + run.seconds * 1000;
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
  const before = level(difficulty, run.score);
  const unlocked = submit(run, players[active], current, answer.value, expired);
  save();
  $('problem').hidden = true;
  const solution = expression() + ' = ' + current.answer;
  if (run.over) {
    beep(255);
    showResults(expired ? 'Time’s up!' : 'Run over!', solution);
    return;
  }
  stats();
  beep(880);
  $('bubble').textContent = 'Woohoo!';
  const feedback = $('feedback');
  feedback.hidden = false;
  feedback.replaceChildren();
  line('Correct! +1 coin', feedback);
  line(solution, feedback).classList.toggle('long', solution.length > 15);
  const newLevel = level(difficulty, run.score);
  if (newLevel > before) line('Level ' + newLevel + ' unlocked!', feedback);
  if (newLevel > before || unlocked.length) celebrate();
  for (const badge of unlocked) {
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
$('next').onclick = () => {
  if (playing && !run.over && !timer && !dialog.open) ask();
};

function focusGame() {
  if (!document.fullscreenElement && document.fullscreenEnabled) {
    document.documentElement.requestFullscreen().catch(() => {
      // Visibility and focus handling also work outside fullscreen.
    });
  }
}

function showScreen(view) {
  playing = view === 'game';
  for (const id of ['home', 'game', 'results']) $(id).hidden = view !== id;
  $('pause').hidden = !playing;
  for (const id of ['board', 'badges', 'settings', 'switch']) $(id).hidden = view !== 'home';
  document.body.classList.toggle('playing', view !== 'home');
}

function startRun() {
  beep(660);
  focusGame();
  showScreen('game');
  run = newRun(difficulty, mode, duration);
  nextQuestion = session(difficulty, mode);
  ask();
}
$('start').onclick = $('retry').onclick = startRun;

function showResults(title, solution = '') {
  showScreen('results');
  $('bubble').textContent = run.personalBest ? 'New best!' : 'Nice try!';
  $('outcome').textContent = title;
  $('solution').textContent = solution;
  $('solution').hidden = !solution;
  $('summary').textContent = players[active].name + ' · ' + run.score + ' correct · Level ' +
    level(difficulty, run.score) + (run.personalBest ? ' · New best!' : '');
  $('bestTitle').textContent = capitalise(difficulty) + ' · Best runs';
  drawBoard($('standings'), difficulty);
  $('retry').focus();
}

$('menu').onclick = () => {
  showScreen('home');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  $('bubble').textContent = "Let's go!";
  $('start').focus();
};

function pause(away) {
  if (!playing || dialog.open) return;
  if (timer && performance.now() >= deadline) {
    finishQuestion(true);
    return;
  }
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
  line(players[active].name + ' · ' + run.score + ' correct in a row');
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
  run.over = true;
  showResults('Great practice!');
};

restore();
showPlayer();
showSound();
