// Účty, ukládání a hodnocení. Všechno zůstává v localStorage tohohle prohlížeče.
// shortcut: heslo jen odděluje lidi na jednom počítači, není to ochrana dat.
// Přenos mezi počítači by potřeboval server.

const STORE = 'psani';

function loadAll() {
  const raw = localStorage.getItem(STORE);
  try {
    return JSON.parse(raw) || { users: {} };
  } catch {
    localStorage.setItem(STORE + '-zaloha', raw); // ať se rozbitá data nepřepíšou
    return { users: {} };
  }
}

function saveAll(data) {
  localStorage.setItem(STORE, JSON.stringify(data));
}

async function hashPassword(name, password) {
  const bytes = new TextEncoder().encode(`${name}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const newUser = pass => ({ pass, last: 0, open: {}, done: {} });

// známka jako ve škole, rozhoduje hlavně přesnost
function grade(accuracy) {
  if (accuracy >= 97) return 1;
  if (accuracy >= 94) return 2;
  if (accuracy >= 90) return 3;
  if (accuracy >= 83) return 4;
  return 5;
}

// nejčastěji pokažené znaky: [[znak, počet], ...]
function worst(bad, count = 3) {
  return Object.entries(bad).sort((a, b) => b[1] - a[1]).slice(0, count);
}

const showChar = ch => (ch === ' ' ? 'mezera' : ch);

// result a previous: { speed, accuracy, bad }
function advice(result, previous) {
  const tips = [];
  if (result.accuracy < 94) tips.push('Zpomal. Nejdřív se uč psát bez chyb, rychlost přijde sama.');
  else if (result.accuracy >= 97 && result.speed < 100) tips.push('Přesnost máš výbornou, teď můžeš zkusit trochu přidat.');
  else if (result.accuracy >= 97) tips.push('Paráda, můžeš jít dál.');
  else tips.push('Dobrý. Ještě jednou a bude to skoro bez chyb.');

  const bad = worst(result.bad);
  if (bad.length) tips.push(`Procvič si hlavně: ${bad.map(([ch, n]) => `${showChar(ch)} (${n}×)`).join(', ')}.`);

  if (previous) {
    const faster = result.speed - previous.speed;
    const better = result.accuracy - previous.accuracy;
    if (faster > 0) tips.push(`Od minula jsi o ${faster} znaků/min rychlejší.`);
    if (faster < 0) tips.push(`Minule to bylo o ${-faster} znaků/min rychlejší.`);
    if (better > 0) tips.push(`Přesnost šla nahoru o ${better} %.`);
    if (better < 0) tips.push(`Přesnost klesla o ${-better} %.`);
  }
  return tips;
}

if (typeof module !== 'undefined') module.exports = { grade, advice, worst };
