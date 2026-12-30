import { api, connect, playerCode } from './family.js';
import { newPlayer } from './runs.js';
import { paint } from './assets/art.js';

const $ = id => document.getElementById(id);
const dialog = $('profiles');
const tabs = ['local', 'login', 'signup'];
const avatars = ['green', 'violet', 'orange'];

export function avatar(canvas, id) {
  paint(canvas, avatars[id % avatars.length]);
}

function localProfiles(players, active, select) {
  const slots = $('slots');
  const nickname = $('nickname');
  let selected;
  function choose(id) {
    selected = id;
    nickname.value = players[id]?.name || '';
    nickname.setCustomValidity('');
    [...slots.children].forEach((button, index) => button.setAttribute('aria-pressed', id === index));
    if (!players[id]) nickname.focus();
  }
  slots.replaceChildren();
  for (let id = 0; id < Math.min(20, players.length + 1); id++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tile';
    const icon = document.createElement('canvas');
    avatar(icon, id);
    button.append(icon, players[id]?.name || '+ Add');
    button.onclick = () => choose(id);
    slots.append(button);
  }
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
    players[selected] ??= newPlayer();
    players[selected].name = name;
    select(selected);
    dialog.close();
  };
}

export function initProfiles({ players, active, select, changeAccount }) {
  let family;
  let privateCode;
  let registering;
  let busy = false;
  let draft;
  const notice = $('notice');

  function page(tab) {
    registering = tab === 'signup';
    const local = tab === 'local';
    $('tabs').hidden = !api || !!family;
    $('selectPlayer').hidden = !local;
    $('signedIn').hidden = !family;
    $('account').hidden = local || !!family;
    $('joinFields').hidden = !registering;
    $('alias').disabled = $('invite').disabled = !registering;
    $('loginFields').hidden = $('code').disabled = registering;
    $('cancel').textContent = family ? 'Back to game' : 'Cancel';
    $('who').textContent = family ? 'Family account' : 'Who’s playing?';
    $('connect').textContent = registering ? 'Create account' : 'Sign in';
    $('help').textContent = registering
      ? 'Use a nickname. New accounts start fresh. Local scores stay on this device.'
      : 'Use the code you saved when you joined. You’ll stay signed in until you reload or close this tab.';
    notice.textContent = '';
    for (const id of tabs) $(id).setAttribute('aria-pressed', id === tab);
    if (family) {
      $('identity').textContent = 'Signed in as ' + family.state.me.name;
      $('privateCode').type = 'password';
      $('privateCode').value = privateCode;
      $('reveal').textContent = 'Show code';
      $('copy').textContent = 'Copy code';
      if (family.pending) notice.textContent = 'Results waiting to sync. Sign in here again to retry.';
    } else if (local) {
      localProfiles(players, active(), select);
    }
  }

  for (const tab of tabs) $(tab).onclick = () => page(tab);
  $('switch').onclick = () => {
    page(family ? 'signedIn' : api ? 'login' : 'local');
    dialog.showModal();
    if (family) $('cancel').focus();
    else if (api) $('login').focus();
    else $('slots').children[active()].focus();
  };
  dialog.oncancel = event => { if (busy) event.preventDefault(); };
  dialog.onclose = () => {
    $('account').reset();
    $('privateCode').value = '';
  };
  $('cancel').onclick = () => dialog.close();
  $('account').onsubmit = async event => {
    event.preventDefault();
    if (busy) return;
    const name = $('alias').value.trim();
    // Retain the same code for a retry if the first registration response was lost.
    if (registering && draft?.name !== name) draft = { name, code: playerCode() };
    const code = registering ? draft.code : $('code').value.trim();
    if (!/^[\w-]{22}$/.test(code)) {
      notice.textContent = 'Enter your 22-character player code.';
      return;
    }
    busy = true;
    const controls = dialog.querySelectorAll('button');
    controls.forEach(button => { button.disabled = true; });
    notice.textContent = 'Connecting…';
    try {
      const result = await connect(code, registering ? { name, invite: $('invite').value.trim() } : null);
      if (result.error) {
        notice.textContent = result.error;
        return;
      }
      family = result;
      privateCode = code;
      draft = undefined;
      $('account').reset();
      changeAccount(family);
      if (registering) page('signedIn');
      else dialog.close();
    } finally {
      busy = false;
      controls.forEach(button => { button.disabled = false; });
    }
  };
  $('reveal').onclick = () => {
    const show = $('privateCode').type === 'password';
    $('privateCode').type = show ? 'text' : 'password';
    $('reveal').textContent = show ? 'Hide code' : 'Show code';
  };
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(privateCode);
      $('copy').textContent = 'Copied!';
    } catch {
      notice.textContent = 'Choose Show code to copy it by hand.';
    }
  };
  $('logout').onclick = () => {
    family = privateCode = undefined;
    $('privateCode').value = '';
    $('identity').textContent = '';
    changeAccount(null);
    page('login');
  };
}
