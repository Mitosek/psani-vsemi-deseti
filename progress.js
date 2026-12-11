// Účty, ukládání a hodnocení. Základ je v localStorage, přes internet ho posílá cloud.js.
// Bez nastaveného config.js heslo jen odděluje lidi na jednom počítači.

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

const newUser = pass => ({ pass, last: 0, open: {}, done: {}, days: [] });

// den podle místního času, např. 2026-12-11
const dayKey = date => new Date(date).toLocaleDateString('sv-SE');

// kolik dní v řadě se psalo; dnešek se ještě dá dohnat, takže řadu nepřeruší
function streak(user, today = new Date()) {
  const days = new Set([...(user.days || []), ...Object.values(user.done).flat().map(run => dayKey(run.date))]);
  const day = new Date(today);
  if (!days.has(dayKey(day))) day.setDate(day.getDate() - 1);
  let count = 0;
  for (; days.has(dayKey(day)); day.setDate(day.getDate() - 1)) count++;
  return count;
}

// Hvězdičky: 1 = prošel, 2 a 3 chtějí navíc rychlost, která s dalšími skupinami roste.
function targets(group) {
  return [
    { accuracy: 90, speed: 0 },
    { accuracy: 95, speed: 50 + group * 2 },
    { accuracy: 98, speed: 80 + group * 3 },
  ];
}

function stars({ accuracy, speed }, group) {
  return targets(group).filter(t => accuracy >= t.accuracy && speed >= t.speed).length;
}

// úroveň se otevře, když je ta předchozí aspoň na jednu hvězdičku
function unlocked(levels, i, done) {
  const passed = level => (done[level.id] || []).some(run => stars(run, level.group) > 0);
  return i === 0 || Boolean(levels[i].free) || Boolean(done[levels[i].id]) || passed(levels[i - 1]);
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
  else if (result.accuracy >= 97) tips.push('Paráda, skoro bez chyby.');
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

// Spojí pokrok ze dvou počítačů. Dokončené pokusy se nikdy nezahodí,
// rozdělaná lekce se bere z toho, kde se psalo naposled.
function mergeUsers(a, b) {
  if (!a || !b) return a || b;
  const [newer, older] = (a.updated || 0) >= (b.updated || 0) ? [a, b] : [b, a];
  // po vymazání postupu se starší pokusy z jiného počítače nesmí vrátit
  const resetAt = Math.max(a.resetAt || 0, b.resetAt || 0);
  const done = {};
  for (const name of Object.keys({ ...older.done, ...newer.done })) {
    const byDate = new Map([...(older.done[name] || []), ...(newer.done[name] || [])].map(run => [run.date, run]));
    const runs = [...byDate.values()].filter(run => run.date > resetAt).sort((x, y) => x.date - y.date).slice(-20);
    if (runs.length) done[name] = runs;
  }
  const knows = (newer.resetAt || 0) === resetAt;
  const days = [...new Set([older, newer].flatMap(u => ((u.resetAt || 0) === resetAt ? u.days || [] : [])))].sort();
  return { ...newer, done, days, resetAt, open: knows ? newer.open : {}, last: knows ? newer.last : 0 };
}

if (typeof module !== 'undefined') module.exports = { dayKey, streak, targets, stars, unlocked, advice, worst, mergeUsers };
