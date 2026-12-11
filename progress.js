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

const newUser = pass => ({ pass, last: 0, open: {}, done: {}, days: [], badges: [] });

// den podle místního času, např. 2026-12-11
const dayKey = date => new Date(date).toLocaleDateString('sv-SE');

// kolik dní v řadě se psalo; dnešek se ještě dá dohnat, takže řadu nepřeruší
const allRuns = user => Object.values(user.done).flat();
const practiceDays = user => new Set([...(user.days || []), ...allRuns(user).map(run => dayKey(run.date))]);

function streak(user, today = new Date()) {
  const days = practiceDays(user);
  const day = new Date(today);
  if (!days.has(dayKey(day))) day.setDate(day.getDate() - 1);
  let count = 0;
  for (; days.has(dayKey(day)); day.setDate(day.getDate() - 1)) count++;
  return count;
}

// nejdelší série za celou dobu, odznak se nesmí ztratit vynechaným dnem
function longestStreak(user) {
  let longest = 0;
  let count = 0;
  let previous = null;
  for (const key of [...practiceDays(user)].sort()) {
    // dny se porovnávají v UTC, ať nevadí letní čas
    const day = Date.parse(key) / 86400000;
    count = day - previous === 1 ? count + 1 : 1;
    previous = day;
    longest = Math.max(longest, count);
  }
  return longest;
}

// průměr za každý den, kdy se psalo; posledních 30 takových dní
function dailyAverages(user) {
  const days = new Map();
  // běhy kratší než 3 s nemají rychlost, ty se nepočítají
  for (const run of allRuns(user).filter(r => r.speed > 0)) {
    const key = dayKey(run.date);
    days.set(key, [...(days.get(key) || []), run]);
  }
  const mean = (runs, what) => Math.round(runs.reduce((sum, r) => sum + r[what], 0) / runs.length);
  return [...days.keys()].sort().slice(-30)
    .map(day => ({ day, speed: mean(days.get(day), 'speed'), accuracy: mean(days.get(day), 'accuracy') }));
}

const BADGES = [
  { id: 'first', name: 'První krok', how: 'Dopiš první úroveň nebo test.', got: u => allRuns(u).length > 0 },
  { id: 'streak3', name: 'Tři dny v kuse', how: 'Piš 3 dny v řadě.', got: u => longestStreak(u) >= 3 },
  { id: 'streak7', name: 'Celý týden', how: 'Piš 7 dní v řadě.', got: u => longestStreak(u) >= 7 },
  { id: 'speed100', name: 'Stovka', how: 'Napiš aspoň 100 znaků za minutu.', got: u => allRuns(u).some(r => r.speed >= 100) },
  { id: 'speed200', name: 'Dvoustovka', how: 'Napiš aspoň 200 znaků za minutu.', got: u => allRuns(u).some(r => r.speed >= 200) },
  { id: 'clean', name: 'Bez chyby', how: 'Dopiš cokoliv bez jediné chyby.', got: u => allRuns(u).some(r => r.errors === 0) },
  { id: 'stars30', name: 'Sběratel hvězd', how: 'Získej 30 hvězd.', got: (u, levels) => levels.reduce((sum, l) => sum + Math.max(0, ...(u.done[l.id] || []).map(r => stars(r, l.group))), 0) >= 30 },
  { id: 'final', name: 'Finalista', how: 'Dopiš Velký text.', got: u => Boolean(u.done['Velký text (finále)']) },
];

// zapíše nově získané odznaky k uživateli a vrátí je
function newBadges(user, levels) {
  const have = user.badges || [];
  const fresh = BADGES.filter(b => !have.includes(b.id) && b.got(user, levels));
  user.badges = [...have, ...fresh.map(b => b.id)];
  return fresh;
}

// žebříček: rychlost, pak přesnost, a při úplné shodě má přednost ten, kdo to dokázal dřív
const compareScores = (a, b) => b.speed - a.speed || b.accuracy - a.accuracy || a.date - b.date;

// řazení, které si jde vybrat v žebříčku; shody vždycky rozhodne compareScores
const ORDERS = {
  speed: compareScores,
  accuracy: (a, b) => b.accuracy - a.accuracy || compareScores(a, b),
  date: (a, b) => b.date - a.date || compareScores(a, b),
};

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
  const union = key => [...new Set([older, newer].flatMap(u => ((u.resetAt || 0) === resetAt ? u[key] || [] : [])))].sort();
  return { ...newer, done, days: union('days'), badges: union('badges'), resetAt, open: knows ? newer.open : {}, last: knows ? newer.last : 0 };
}

if (typeof module !== 'undefined') module.exports = { ORDERS, compareScores, BADGES, newBadges, longestStreak, dailyAverages, dayKey, streak, targets, stars, unlocked, advice, worst, mergeUsers };
