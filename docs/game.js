import { paint } from './assets/art.js';
import { badges, difficulties, level, session, symbols } from './maths.js';
import { leaderboard, loadPlayers, newPlayer, newRun, submit } from './runs.js';
import { api } from './family.js';
import { initProfiles, avatar } from './profiles.js';
import { celebrate } from './rewards.js';

const $ = id => document.getElementById(id);
const dialog = $('popup');
const answer = $('answer');
const key = 'infinite-maths-v2';
let players = [newPlayer()];
let family;
let onlinePlayer;
let boardStatus = '';
let refreshBoard;
let track;
let music = true;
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
    music = data.music !== false;
    sound = data.sound !== false;
    if ([0, 15, 30, 60].includes(data.duration)) duration = data.duration;
  } catch {
    // Storage may be blocked or contain unreadable data. Play in memory.
  }
}

function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ players, active, sound, music, duration }));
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

function updateMusic() {
  $('music').setAttribute('aria-pressed', music);
  if (!music || !timer || document.hidden) {
    track?.pause();
    return;
  }
  if (!track) {
    track = new Audio(new URL('./assets/dino-dash.mp3', import.meta.url));
    track.loop = true;
    track.volume = .45;
  }
  track.play().catch(error => {
    if (error.name !== 'AbortError' && timer && music) {
      music = false;
      updateMusic();
    }
  });
}

$('music').onclick = () => {
  music = !music;
  updateMusic();
  save();
  if (timer) answer.focus();
};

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
  line('The music note switches the soundtrack on or off. The speaker controls sound effects.');
  line(family ? 'Finished games sync to your family account.' : 'Local players keep their scores on this device.');
};

$('badges').onclick = () => {
  const player = currentPlayer();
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

function currentPlayer() {
  return onlinePlayer ?? players[active];
}

function myIndex() {
  return family ? family.state.board.findIndex(p => p.id === onlinePlayer.id) : active;
}

function showPlayer() {
  const { name } = currentPlayer();
  $('name').textContent = api && !family && name === 'Guest' ? 'Sign in' : name;
  $('switch').setAttribute('aria-label', 'Switch player, currently ' + name);
  avatar($('switch').querySelector('canvas'), myIndex());
}

async function sync() {
  if (!family) return;
  const account = family;
  boardStatus = 'Syncing…';
  const result = await account.sync();
  if (family !== account) return;
  if (result.error) {
    boardStatus = account.pending ? 'Offline · Scores waiting to sync' : 'Offline · Showing last scores';
  } else {
    // Never overwrite a run that started while a previous upload was in flight.
    if (!playing) onlinePlayer = structuredClone(result.me);
    boardStatus = 'Family leaderboard';
  }
  if (!$('results').hidden) {
    $('sync').textContent = boardStatus;
    drawBoard($('standings'), difficulty);
  }
  refreshBoard?.();
}

window.addEventListener('online', sync);
setInterval(() => {
  if (!document.hidden && (refreshBoard || !$('results').hidden || family?.pending)) sync();
}, 15000);

function capitalise(word) {
  return word[0].toUpperCase() + word.slice(1);
}

function drawBoard(container, filter) {
  container.replaceChildren();
  const mine = myIndex();
  const board = family ? family.state.board.map((p, id) => id === mine ? onlinePlayer : p) : players;
  for (const { id, name, best, rank } of leaderboard(board, filter)) {
    const row = document.createElement('div');
    row.className = 'ranking' + (id === mine ? ' current' : '');
    const icon = document.createElement('canvas');
    avatar(icon, id);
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
  const status = line('');
  if (api && !family) {
    const login = document.createElement('button');
    login.className = 'tile';
    login.textContent = 'Sign in for family scores';
    login.onclick = () => {
      dialog.close();
      $('switch').click();
    };
    $('details').append(login);
  }
  let selected;
  refreshBoard = () => {
    status.textContent = family ? boardStatus : 'Local scores · 1 point per correct answer';
    drawBoard(list, selected);
  };
  for (const filter of ['all', ...Object.keys(difficulties)]) {
    const button = document.createElement('button');
    button.className = 'tile';
    button.textContent = capitalise(filter);
    button.onclick = () => {
      for (const other of filters.children) other.setAttribute('aria-pressed', button === other);
      selected = filter;
      refreshBoard();
    };
    filters.append(button);
  }
  filters.firstElementChild.click();
  sync();
};

dialog.addEventListener('close', () => { refreshBoard = undefined; });

function stats() {
  $('level').textContent = symbols[current.op] + ' Level ' + level(difficulty, run.score);
  $('score').textContent = currentPlayer().coins;
  $('streak').textContent = run.score;
  const step = difficulties[difficulty].step;
  const trail = $('trail');
  if (trail.children.length !== step) {
    trail.replaceChildren(...Array.from({ length: step }, () => document.createElement('i')));
  }
  [...trail.children].forEach((pip, i) => pip.classList.toggle('lit', i < run.score % step));
}

function tick() {
  const left = Math.max(0, deadline - performance.now());
  $('time').textContent = Math.ceil(left / 1000) + 's';
  $('bar').style.width = (left / (run.seconds * 10)) + '%';
  $('bar').classList.toggle('urgent', left <= 5000);
  if (left === 0) finishQuestion();
}

function stopTimer() {
  clearInterval(timer);
  timer = undefined;
}

function ask() {
  current = nextQuestion(run.score);
  stats();
  $('feedback').textContent = '';
  $('bubble').textContent = 'You got this!';
  $('question').textContent = expression() + ' =';
  $('question').classList.toggle('long', expression().length > 11);
  answer.classList.toggle('long', String(current.answer).length > 6);
  answer.value = '';
  if (document.activeElement !== answer) answer.focus();
  deadline = performance.now() + run.seconds * 1000;
  timer = setInterval(tick, 100);
  tick();
}

function expression() {
  return [current.left, symbols[current.op], current.right].join(' ');
}

function finishQuestion(typing = false) {
  if (!timer) return;
  const expired = performance.now() >= deadline;
  const before = level(difficulty, run.score);
  const unlocked = submit(run, currentPlayer(), current, answer.value, { expired, typing });
  if (!unlocked) return;

  stopTimer();
  run.attempted = true;
  if (!family) save();
  if (run.over) {
    beep(255);
    if (expired) showResults('Time’s up!');
    else showResults('Game over!', expression() + ' = ' + current.answer);
    return;
  }

  if (!run.mastered.includes(current.op)) run.mastered.push(current.op);
  // Keep the input mounted and focused so mobile keyboards stay open.
  ask();
  beep(880);
  const messages = [];
  const newLevel = level(difficulty, run.score);
  if (newLevel > before) messages.push('Level ' + newLevel + ' unlocked!');
  for (const badge of unlocked) messages.push('Badge won! ' + badge.name);
  if (run.score % 5 === 0) messages.push(run.score + ' in a row!');
  $('feedback').textContent = messages.join(' · ');
  $('bubble').textContent = newLevel > before ? 'Level up!' : ['Brilliant!', 'Nice!', 'Great job!'][run.score % 3];
  celebrate(messages.length > 0);
}

function checkInput(event) {
  if (event.isComposing) return;
  const digits = answer.value.replace(/[^0-9]/g, '');
  if (digits !== answer.value) answer.value = digits;
  finishQuestion(true);
}
answer.oninput = checkInput;
answer.oncompositionend = checkInput;
$('problem').onsubmit = event => {
  event.preventDefault();
  finishQuestion();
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
  if (family) run.id = crypto.randomUUID();
  run.mastered = [];
  nextQuestion = session(difficulty, mode);
  ask();
  updateMusic();
}
$('start').onclick = $('retry').onclick = startRun;

function showResults(title, solution = '') {
  showScreen('results');
  updateMusic();
  if (family && run.attempted) {
    const { id, difficulty, score, mode, seconds, mastered } = run;
    family.queue({ id, difficulty, score, mode, seconds, mastered });
  }
  $('sync').hidden = !family;
  $('sync').textContent = 'Syncing…';
  sync();
  $('bubble').textContent = run.personalBest ? 'New best!' : 'Nice try!';
  $('outcome').textContent = title;
  $('solution').textContent = solution;
  $('solution').hidden = !solution;
  $('summary').textContent = currentPlayer().name + ' · ' + run.score + ' correct · Level ' +
    level(difficulty, run.score) + (run.personalBest ? ' · New best!' : '');
  $('bestTitle').textContent = capitalise(difficulty) + ' · Best runs';
  drawBoard($('standings'), difficulty);
  $('retry').focus();
  if (run.personalBest) celebrate(true, true);
}

$('menu').onclick = () => {
  showScreen('home');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  $('bubble').textContent = "Let's go!";
  $('start').focus();
};

function pause(away) {
  if (!playing || !timer || dialog.open) return;
  if (performance.now() >= deadline) {
    finishQuestion();
    return;
  }
  stopTimer();
  updateMusic();
  $('game').hidden = true;
  $('bubble').textContent = 'Break time!';
  modal(away ? 'Back to maths!' : 'Game paused', 'Resume', () => {
    focusGame();
    $('game').hidden = false;
    ask();
    updateMusic();
  }, true);
  line(currentPlayer().name + ' · ' + run.score + ' correct in a row');
  line('You’ll get a new question when you resume.');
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
initProfiles({
  players, active: () => active,
  select(id) {
    active = id;
    save();
    showPlayer();
  },
  changeAccount(account) {
    family = account;
    onlinePlayer = account && structuredClone(account.state.me);
    boardStatus = account ? 'Family leaderboard' : '';
    showPlayer();
    if (family?.pending) sync();
  },
});
updateMusic();
showPlayer();
showSound();
