export const symbols = { add: '+', subtract: '−', multiply: '×', divide: '÷' };
export const operations = Object.keys(symbols);
export const difficulties = {
  easy: { seconds: 30, step: 8, start: 0 },
  medium: { seconds: 25, step: 5, start: 0 },
  hard: { seconds: 20, step: 3, start: 4 },
};

export function level(difficulty, wins) {
  return 1 + Math.floor(wins / difficulties[difficulty].step);
}

// Draw a whole number even when the range exceeds Number.MAX_SAFE_INTEGER.
// Use rejection sampling so every possible value has the same probability.
function integer(low, high) {
  const span = high - low;
  const bits = span.toString(2).length;
  let value;
  do {
    value = 0n;
    for (let remaining = bits; remaining > 0; remaining -= 26) {
      const size = Math.min(remaining, 26);
      const chunk = Math.floor(Math.random() * 2 ** size);
      value = (value << BigInt(size)) + BigInt(chunk);
    }
  } while (value > span);
  return low + value;
}

// Raise both the floor and ceiling so late rounds keep getting harder.
// Hard starts four growth steps ahead of Easy and Medium.
export function makeQuestion(difficulty, op, wins) {
  const stage = BigInt(level(difficulty, wins) - 1 + difficulties[difficulty].start);
  const growth = stage * (stage + 6n);
  if (op === 'multiply' || op === 'divide') {
    const a = integer(3n + 2n * stage, 10n + 3n * stage);
    const b = integer(2n + stage / 2n, 10n + stage);
    return op === 'multiply'
      ? { op, left: a, right: b, answer: a * b }
      : { op, left: a * b, right: b, answer: a };
  }
  const a = integer(12n + growth, 59n + 4n * growth);
  const b = integer(8n + growth / 2n, 39n + 2n * growth);
  if (op === 'add') return { op, left: a, right: b, answer: a + b };
  const [left, right] = a >= b ? [a, b] : [b, a];
  return { op, left, right, answer: left - right };
}

export function matchesAnswer(input, expected) {
  return /^\d+$/.test(input) && input.replace(/^0+(?=\d)/, '') === String(expected);
}

// Each group of four mixed questions uses every operation once.
export function session(difficulty, mode) {
  const bag = [];
  let previous;
  return wins => {
    if (!bag.length) bag.push(...(mode === 'mixed' ? operations : [mode]));
    const [op] = bag.splice(Math.floor(Math.random() * bag.length), 1);
    let question;
    do {
      question = makeQuestion(difficulty, op, wins);
    } while (previous && previous.op === op &&
      previous.left === question.left && previous.right === question.right);
    previous = question;
    return question;
  };
}

export function newProgress() {
  return {
    coins: 0,
    best: 0,
    mastered: [],
  };
}

export const badges = [
  { name: 'First coin', goal: 'Get one right', sprite: 'coin', earned: p => p.coins >= 1 },
  { name: 'High five', goal: 'Get 5 right in a row', sprite: 'heart', earned: p => p.best >= 5 },
  { name: 'All-rounder', goal: 'Solve all 4 types', sprite: 'green', earned: p => p.mastered.length === 4 },
  { name: 'Treasure hunter', goal: 'Collect 25 coins', sprite: 'chest', earned: p => p.coins >= 25 },
  { name: 'Dino dash', goal: 'Get 15 right in a row', sprite: 'violet', earned: p => p.best >= 15 },
  { name: 'Maths hero', goal: 'Collect 100 coins', sprite: 'cup', earned: p => p.coins >= 100 },
];

export function record(progress, op, correct, streak) {
  const pending = badges.filter(badge => !badge.earned(progress));
  if (correct) {
    progress.coins++;
    progress.best = Math.max(progress.best, streak + 1);
    if (!progress.mastered.includes(op)) progress.mastered.push(op);
  }
  return {
    streak: correct ? streak + 1 : 0,
    unlocked: pending.filter(badge => badge.earned(progress)),
  };
}
