const $ = id => document.getElementById(id);
const input = $('input');

const FINGERS = ['levý malík', 'levý prsteník', 'levý prostředník', 'levý ukazovák', 'palec', 'pravý ukazovák', 'pravý prostředník', 'pravý prsteník', 'pravý malík'];

let userName, user;  // kdo je přihlášený a jeho uložená data
const LEVELS = buildLevels(LESSONS);
let current = 0;     // číslo úrovně
let lines, row;      // řádky textu a na kterém jsme
let prev;            // co bylo v řádku před posledním úhozem
let hits, errors, fixes, time, bad, last;
let testing = false;       // běží minutový test, ne úroveň
let started, countdown;    // kdy test začal
let score;                 // výsledek testu, který jde zapsat do žebříčku
const MINUTE = 60000;

// --- klávesnice a seznam lekcí ---

for (const keys of ROWS) {
  const div = document.createElement('div');
  div.className = 'row';
  for (const [code, plain, shift, , finger] of keys) {
    const key = document.createElement('div');
    key.className = `key f${finger}`;
    key.dataset.code = code;
    const isLetter = shift === plain.toUpperCase() && shift !== plain;
    key.textContent = isLetter ? shift : plain;
    if (shift && !isLetter) key.dataset.shift = shift;
    div.append(key);
  }
  $('keyboard').append(div);
}

// --- přihlášení ---

$('login').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('name').value.trim();
  const password = $('password').value;
  if (!name || !password) return;
  const pass = await hashPassword(name, password);
  if (cloudOn()) return onlineLogin(e.submitter.value === 'new', name, password, pass);
  const data = loadAll();
  const exists = Object.hasOwn(data.users, name);

  if (e.submitter.value === 'new') {
    if (exists) return ($('message').textContent = 'Tohle jméno už tu někdo má.');
    data.users[name] = newUser(pass);
  } else if (!exists || data.users[name].pass !== pass) {
    return ($('message').textContent = 'Špatné jméno nebo heslo. Jsi tu poprvé? Založ si účet.');
  }
  data.current = name;
  saveAll(data);
  enter(name);
});

async function onlineLogin(isNew, name, password, pass) {
  $('message').textContent = 'Připojuju…';
  const buttons = $('login').querySelectorAll('button[value]');
  buttons.forEach(b => (b.disabled = true));
  try {
    const session = await cloudSign(isNew, name, password);
    const remote = await cloudPull(session);
    const data = loadAll();
    let local = Object.hasOwn(data.users, name) ? data.users[name] : null;
    // cizí místní účet se stejným jménem nepřepisujeme, jen ho odsuneme
    if (local && local.pass !== pass) {
      data.users[`${name} (místní)`] = local;
      local = null;
    }
    // dřívější pokrok z tohohle počítače se přenese na internet
    data.users[name] = mergeUsers(local, remote) || newUser(pass);
    data.current = name;
    data.session = session;
    saveAll(data);
    enter(name);
    sync();
  } catch (error) {
    $('message').textContent = cloudError(error.message);
  } finally {
    buttons.forEach(b => (b.disabled = false));
  }
}

let timer, syncing = Promise.resolve();

// jedno ukládání po druhém, ať se nepředbíhají
function sync() {
  clearTimeout(timer);
  timer = null;
  const { session } = loadAll();
  const name = userName;
  if (!cloudOn() || !session) return syncing;
  syncing = syncing.then(async () => {
    try {
      const remote = await cloudPull(session);
      if (userName !== name) return;
      user = mergeUsers(user, remote);
      keep();
      if (!$('menu').hidden) menu();
      await cloudPush(session, user);
      $('sync').textContent = 'uloženo na internetu';
    } catch {
      $('sync').textContent = 'bez připojení, ukládám jen tady';
    }
  });
  return syncing;
}

function enter(name) {
  userName = name;
  user = loadAll().users[name];
  $('login').reset();
  if ($('password').type === 'text') $('eye').click();
  $('message').textContent = '';
  $('login').hidden = true;
  $('app').hidden = false;
  $('who').textContent = $('account').textContent = name;
  menu();
}

$('logout').onclick = async () => {
  await sync();
  const data = loadAll();
  delete data.current;
  delete data.session;
  saveAll(data);
  leave();
};

// přepisuje jen přihlášeného, ostatní účty nechá být
function save() {
  user.updated = Date.now();
  keep();
  // posílá se nejvýš jednou za 3 s
  if (cloudOn()) timer ??= setTimeout(sync, 3000);
}

function keep() {
  const data = loadAll();
  data.users[userName] = user;
  saveAll(data);
}

// --- průběh lekce ---

const VIEWS = ['menu', 'practice', 'result', 'board', 'overview', 'settings'];

function show(id, title) {
  stopTest();
  for (const view of VIEWS) $(view).hidden = view !== id;
  $('title').textContent = title;
  $('stats').textContent = '';
  document.querySelectorAll('nav [data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === (testing && id === 'practice' ? 'test' : id)));
}

const levelName = level => `${LESSONS[level.group].name} · ${level.step}`;
const starText = count => '★'.repeat(count) + '☆'.repeat(3 - count);
const best = level => Math.max(0, ...(user.done[level.id] || []).map(run => stars(run, level.group)));

// --- rozcestník ---

function menu() {
  const cards = LESSONS.map((lesson, group) => {
    const card = document.createElement('div');
    card.className = 'group';
    const heading = document.createElement('h3');
    heading.textContent = lesson.name;
    const row = document.createElement('div');
    row.className = 'levels';
    LEVELS.forEach((level, i) => {
      if (level.group !== group) return;
      const button = document.createElement('button');
      button.className = 'level';
      button.disabled = !unlocked(LEVELS, i, user.done);
      button.append(level.label, span(button.disabled ? 'zamčeno' : starText(best(level)), 'stars'));
      button.setAttribute('aria-label', `${levelName(level)} ${level.label}, ${button.disabled ? 'zamčeno' : `hvězdy: ${best(level)} ze 3`}`);
      button.onclick = () => open(i);
      row.append(button);
    });
    card.append(heading, row);
    return card;
  });
  // dlouhé texty jsou volné pro všechny, ať je nemusí nikdo hledat dole
  const isFree = group => !LESSONS[group].learn;
  $('groups').replaceChildren(...cards.filter((_, i) => isFree(i)), ...cards.filter((_, i) => !isFree(i)));

  const earned = LEVELS.reduce((sum, level) => sum + best(level), 0);
  $('total').textContent = `Máš ${earned} z ${LEVELS.length * 3} hvězd.`;
  const days = streak(user);
  $('streak').textContent = days
    ? `Dní v řadě: ${days}.${(user.days || []).includes(dayKey(Date.now())) ? '' : ' Dnes ještě nemáš nic dopsáno, ať o ně nepřijdeš.'}`
    : 'Dopiš dnes jednu úroveň nebo test a začne ti denní série.';
  const resume = unlocked(LEVELS, user.last, user.done) ? user.last : 0;
  $('resume').textContent = `Pokračovat: ${levelName(LEVELS[resume])}`;
  $('resume').onclick = () => open(resume);
  show('menu', 'Lekce');
}

// --- průběh úrovně ---

function open(i) {
  testing = false;
  current = i;
  const { id, text } = LEVELS[i];
  lines = splitLines(text);

  // rozdělaná úroveň pokračuje tam, kde skončila
  let saved = user.open[id];
  if (!saved || saved.row >= lines.length) saved = { row: 0, typed: '', hits: 0, errors: 0, fixes: 0, time: 0, bad: {} };
  ({ row, hits, errors, fixes, time, bad } = saved);
  input.value = prev = saved.typed;
  last = null;

  // samotné otevření nic neposílá, jinak by starý počítač přebil novější pokrok
  user.last = i;
  keep();
  show('practice', `${levelName(LEVELS[i])} – ${LEVELS[i].label}`);
  render();
  input.focus();
}

function restart() {
  if (testing) return startTest();
  delete user.open[LEVELS[current].id];
  open(current);
}

function span(ch, cls) {
  const el = document.createElement('span');
  el.textContent = ch;
  el.className = cls;
  return el;
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');

function animate(id, frames) {
  if (!calm.matches) $(id).animate(frames, { duration: 220, easing: 'ease-out' });
}

// klávesa na obrazovce se pohne spolu s tou skutečnou
const keyOnScreen = code => document.querySelector(`.key[data-code="${CSS.escape(code)}"]`);
document.addEventListener('keydown', e => keyOnScreen(e.code)?.classList.add('down'));
document.addEventListener('keyup', e => keyOnScreen(e.code)?.classList.remove('down'));
// po Alt+Tab už keyup nepřijde
addEventListener('blur', () => document.querySelectorAll('.key.down').forEach(k => k.classList.remove('down')));

function render() {
  const line = lines[row];
  const typed = input.value;
  const firstError = [...typed].findIndex((ch, i) => ch !== line[i]);

  $('target').replaceChildren(...[...line].map((ch, i) =>
    span(ch, i < typed.length ? 'done' : i === typed.length ? 'now' : '')));
  $('typed').replaceChildren(
    ...[...typed].map((ch, i) => span(ch, ch === line[i] ? '' : 'wrong')),
    span('', 'caret'));
  $('next').textContent = lines[row + 1] || '';

  document.querySelectorAll('.key.press').forEach(k => k.classList.remove('press'));

  if (firstError !== -1) {
    highlight([{ code: 'Backspace' }]);
    $('hint').textContent = 'Máš tam chybu. Smaž ji Backspacem.';
  } else {
    const ch = line[typed.length];
    const strokes = ch && strokesFor(ch);
    if (strokes) {
      highlight(strokes);
      $('hint').textContent = describe(ch, strokes);
    }
  }
  stats();
}

function stats() {
  const where = testing ? `zbývá ${Math.ceil((MINUTE - time) / 1000)} s` : `řádek ${row + 1}/${lines.length}`;
  $('stats').textContent = `${where} · ${speed()} znaků/min · přesnost ${accuracy()} % · chyby ${errors} · mazání ${fixes}`;
}

function highlight(strokes) {
  for (const { code, mod } of strokes) {
    for (const c of [code, mod]) {
      if (c) document.querySelector(`[data-code="${c}"]`).classList.add('press');
    }
  }
}

// např. "ď: ˇ se Shiftem (pravý malík), potom d (levý prostředník)"
function describe(ch, strokes) {
  const parts = strokes.map(({ code, mod }) => {
    const [, plain, , , finger] = KEYS.find(k => k[0] === code);
    const holding = mod === 'AltRight' ? ' s AltGr' : mod ? ' se Shiftem' : '';
    return `${plain}${holding} (${FINGERS[finger]})`;
  });
  // u obyčejné klávesy stačí říct prst
  if (strokes.length === 1 && !strokes[0].mod) return `${showChar(ch)}: ${FINGERS[KEYS.find(k => k[0] === strokes[0].code)[4]]}`;
  return `${showChar(ch)}: ${parts.join(', potom ')}`;
}

// první tři vteřiny by rychlost jen skákala
const speed = () => (time > 3000 ? Math.round((hits - errors) / (time / 60000)) : 0);
const accuracy = () => (hits ? Math.floor((hits - errors) / hits * 100) : 100);

input.addEventListener('input', e => {
  // rozepsaný háček nebo čárka ještě není znak
  if (e.isComposing) return;
  check();
});
input.addEventListener('compositionend', check);

function check() {
  const line = lines[row];
  if (input.value.length > line.length) input.value = input.value.slice(0, line.length);
  const value = input.value;
  if (value === prev) return;

  const now = Date.now();
  if (testing) {
    // v testu běží hodiny pořád, od prvního úhozu
    if (!started) {
      started = now;
      countdown = setInterval(tick, 250);
    }
    time = now - started;
    if (time >= MINUTE) return finishTest();
  } else {
    // pauzy delší než 5 s se do času nepočítají
    if (last) time += Math.min(now - last, 5000);
    last = now;
  }

  const errorsBefore = errors;
  let same = 0;
  while (same < prev.length && prev[same] === value[same]) same++;
  if (same < prev.length) fixes++;
  for (let i = same; i < value.length; i++) {
    hits++;
    if (value[i] !== line[i]) {
      errors++;
      bad[line[i]] = (bad[line[i]] || 0) + 1;
    }
  }
  prev = value;
  if (errors > errorsBefore) animate('typed', { transform: ['none', 'translateX(-7px)', 'translateX(6px)', 'translateX(-3px)', 'none'] });

  if (value === line) {
    if (row === lines.length - 1) return testing ? finishTest() : finish();
    row++;
    input.value = prev = '';
    animate('target', { opacity: [0, 1], transform: ['translateY(14px)', 'none'] });
  }
  if (!testing) {
    user.open[LEVELS[current].id] = { row, typed: prev, hits, errors, fixes, time, bad };
    save();
  }
  render();
}

// --- minutový test ---

function startTest() {
  testing = true;
  const words = [];
  while (words.length < 300) words.push(...[...WORDS].sort(() => Math.random() - 0.5));
  lines = splitLines(words.slice(0, 300).join(' '));
  row = hits = errors = fixes = time = 0;
  bad = {};
  input.value = prev = '';
  show('practice', 'Test na minutu');
  started = null;
  render();
  input.focus();
}

function tick() {
  time = Math.min(Date.now() - started, MINUTE);
  if (time >= MINUTE) return finishTest();
  stats();
}

function stopTest() {
  clearInterval(countdown);
}

function addDay() {
  user.days = [...new Set([...(user.days || []), dayKey(Date.now())])].slice(-400);
}

function finishTest() {
  time = MINUTE;
  score = { name: userName, speed: speed(), accuracy: accuracy(), date: Date.now() };
  const runs = (user.done.test ||= []);
  const record = Math.max(0, ...runs.map(run => run.speed));
  runs.push({ date: score.date, speed: score.speed, accuracy: score.accuracy, errors, fixes, bad });
  if (runs.length > 20) runs.shift();
  addDay();
  const badges = badgeTips();
  save();

  show('result', 'Test na minutu');
  $('grade').textContent = score.speed;
  $('grade').setAttribute('aria-label', `${score.speed} znaků za minutu`);
  $('verdict').textContent = 'znaků za minutu';
  $('summary').textContent = `přesnost ${score.accuracy} % · chyby ${errors} · mazání ${fixes}`;
  const tips = [record && score.speed > record ? `Nový rekord! Dřív to bylo ${record}.` : record ? `Tvůj rekord je ${Math.max(record, score.speed)}.` : 'Tohle je tvůj první test.'];
  const canShare = cloudOn() && score.accuracy >= 90 && score.speed > 0;
  if (score.accuracy < 90) tips.push('Do žebříčku je potřeba přesnost aspoň 90 %.');
  tips.push(...badges);
  list($('tips'), tips);
  resultButtons(false, canShare);
  $('again').focus();
}

function resultButtons(next, share) {
  $('forward').hidden = !next;
  $('share').hidden = !share;
  $('share').disabled = false;
  $('shared').textContent = '';
}

// --- žebříček ---

const NO_RULES = 'Žebříček ještě není ve Firebase povolený (je potřeba nahrát nová pravidla).';
const boardError = error => (String(error.message).includes('Permission denied') ? NO_RULES : 'Nepodařilo se připojit. Zkus to znovu.');

$('share').onclick = async () => {
  $('share').disabled = true;
  $('shared').textContent = 'Zapisuju…';
  try {
    const added = await cloudPostScore(loadAll().session, score);
    $('shared').textContent = added ? 'Zapsáno. Najdeš se v Žebříčku.' : 'V žebříčku už máš lepší výsledek.';
  } catch (error) {
    $('shared').textContent = boardError(error);
    $('share').disabled = false;
  }
};

let entries = []; // naposledy stažený žebříček

function renderScores() {
  const { uid: me } = loadAll().session;
  const order = ORDERS[$('order').value];
  $('scores').replaceChildren(...[...entries].sort(([, a], [, b]) => order(a, b)).slice(0, 20).map(([uid, e], i) => {
    const tr = tableRow([`${i + 1}.`, e.name, e.speed, `${e.accuracy} %`, new Date(e.date).toLocaleDateString('cs')]);
    tr.classList.toggle('me', uid === me);
    return tr;
  }));
}

// vybrané řazení si prohlížeč pamatuje
$('order').value = localStorage.getItem('psani-order') in ORDERS ? localStorage.getItem('psani-order') : 'speed';
$('order').onchange = () => {
  localStorage.setItem('psani-order', $('order').value);
  renderScores();
};

async function board() {
  show('board', 'Žebříček');
  entries = [];
  $('scores').replaceChildren();
  const { session } = loadAll();
  if (!cloudOn() || !session) return ($('boardnote').textContent = 'Žebříček funguje jen s účtem přes internet.');
  $('boardnote').textContent = 'Načítám…';
  try {
    entries = await cloudScores(session);
    renderScores();
    $('boardnote').textContent = entries.length ? '' : 'Zatím tu nikdo není. Udělej si test na minutu a buď první.';
  } catch (error) {
    $('boardnote').textContent = boardError(error);
  }
}

function tableRow(texts) {
  const tr = document.createElement('tr');
  for (const text of texts) {
    const td = document.createElement('td');
    td.textContent = text;
    tr.append(td);
  }
  return tr;
}

// --- hodnocení ---

const VERDICTS = ['Zkus to ještě jednou', 'Prošel jsi', 'Hodně dobré', 'Výborně'];

function finish() {
  const level = LEVELS[current];
  const result = { date: Date.now(), speed: speed(), accuracy: accuracy(), errors, fixes, bad };
  const runs = (user.done[level.id] ||= []);
  const tips = advice(result, runs.at(-1));
  const count = stars(result, level.group);
  const goal = targets(level.group)[count];
  if (goal) tips.unshift(`Na ${count + 1}. hvězdu potřebuješ přesnost ${goal.accuracy} %${goal.speed ? ` a ${goal.speed} znaků/min` : ''}.`);
  runs.push(result);
  if (runs.length > 20) runs.shift();
  delete user.open[level.id];
  addDay();
  tips.push(...badgeTips());
  save();

  show('result', `${levelName(level)} – ${level.label}`);
  $('grade').textContent = starText(count);
  $('grade').setAttribute('aria-label', `Hvězdy: ${count} ze 3`);
  $('verdict').textContent = VERDICTS[count];
  $('summary').textContent = `${result.speed} znaků/min · přesnost ${result.accuracy} % · chyby ${errors} · mazání ${fixes}`;
  list($('tips'), tips);
  const next = current + 1;
  resultButtons(next < LEVELS.length && unlocked(LEVELS, next, user.done), false);
  ($('forward').hidden ? $('again') : $('forward')).focus();
}

function list(el, texts) {
  el.replaceChildren(...texts.map(text => {
    const li = document.createElement('li');
    li.textContent = text;
    return li;
  }));
}

const badgeTips = () => newBadges(user, LEVELS).map(b => `Nový odznak: ${b.name}!`);

const shortDate = day => new Date(`${day}T12:00`).toLocaleDateString('cs', { day: 'numeric', month: 'numeric' });

// jednoduchá čárová křivka v SVG, jedna veličina na jeden graf
function chart(el, points, key, unit) {
  if (points.length < 2) {
    el.textContent = 'Křivka se ukáže, až budeš psát aspoň ve dvou různých dnech.';
    return;
  }
  const values = points.map(p => p[key]);
  const low = Math.max(0, Math.floor(Math.min(...values) / 10 - 0.5) * 10);
  let high = Math.ceil(Math.max(...values) / 10 + 0.5) * 10;
  if (key === 'accuracy') high = Math.min(high, 100);
  const x = i => 40 + (i * 520) / (points.length - 1);
  const y = v => 140 - ((v - low) / (high - low || 1)) * 120;
  const text = (tx, ty, anchor, content) => `<text x="${tx}" y="${ty}" text-anchor="${anchor}">${content}</text>`;
  // do SVG jdou jen čísla a data, žádný text od uživatele
  el.innerHTML = `<svg viewBox="0 0 600 170" role="img" aria-label="Od ${values[0]} do ${values.at(-1)} ${unit}">
    ${[low, (low + high) / 2, high].map(v => `<line x1="40" x2="560" y1="${y(v)}" y2="${y(v)}"/>${text(32, y(v) + 4, 'end', v)}`).join('')}
    <polyline points="${values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/>
    ${points.map((p, i) => `<g><circle class="hit" cx="${x(i)}" cy="${y(p[key])}" r="12"/><circle class="dot" cx="${x(i)}" cy="${y(p[key])}" r="4"/><title>${shortDate(p.day)}: ${p[key]} ${unit}</title></g>`).join('')}
    ${text(x(points.length - 1) + 8, y(values.at(-1)) + 4, 'start', values.at(-1))}
    ${text(40, 164, 'start', shortDate(points[0].day))}${text(560, 164, 'end', shortDate(points.at(-1).day))}
  </svg>`;
}

function badgeList() {
  $('badges').replaceChildren(...BADGES.map(badge => {
    const got = user.badges.includes(badge.id);
    const li = document.createElement('li');
    li.className = got ? 'got' : '';
    li.append(span(badge.name, 'badge-name'), span(got ? 'Máš ho' : badge.how, 'badge-how'));
    return li;
  }));
}

function overview() {
  // i za to, co bylo napsané dřív, než odznaky vznikly
  if (newBadges(user, LEVELS).length) save();
  const points = dailyAverages(user);
  chart($('speedchart'), points, 'speed', 'znaků/min');
  chart($('accuracychart'), points, 'accuracy', '%');
  badgeList();
  const done = LEVELS.filter(level => user.done[level.id]);
  const allBad = {};
  $('table').replaceChildren(...done.map(level => {
    const runs = user.done[level.id];
    for (const run of runs) {
      for (const [ch, n] of Object.entries(run.bad)) allBad[ch] = (allBad[ch] || 0) + n;
    }
    const first = runs[0];
    const latest = runs.at(-1);
    return tableRow([levelName(level), runs.length, `${first.speed} → ${latest.speed}`, `${first.accuracy} → ${latest.accuracy} %`, starText(best(level))]);
  }));

  const passed = done.filter(best);
  const tips = [`Splněné úrovně: ${passed.length} z ${LEVELS.length}.`];
  const weak = worst(allBad, 5);
  if (weak.length) tips.push(`Nejčastěji chybuješ v: ${weak.map(([ch]) => showChar(ch)).join(', ')}.`);
  const poor = done.find(level => best(level) < 2);
  if (poor) tips.push(`Na víc hvězd zkus ${levelName(poor)}.`);
  if (user.done.test) tips.push(`Rekord v testu na minutu: ${Math.max(...user.done.test.map(run => run.speed))} znaků.`);
  list($('totals'), tips);
  show('overview', 'Můj pokrok');
}

// --- nastavení a mazání ---

function ask(question) {
  const dialog = $('confirm');
  $('question').textContent = question;
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true }));
}

function settings() {
  $('problem').textContent = '';
  show('settings', 'Nastavení');
}

$('wipe').onclick = async () => {
  if (!(await ask('Smažou se všechny hvězdy i rozdělané úrovně. Účet zůstane.'))) return;
  const { session } = loadAll();
  user = { ...user, done: {}, open: {}, days: [], badges: [], last: 0, resetAt: Date.now() };
  save();
  await sync();
  if (cloudOn() && session) {
    try {
      await cloudRemoveScore(session);
    } catch {
      $('problem').textContent = 'Postup je smazaný, ale ze žebříčku se tě nepodařilo odebrat. Zkus to znovu s internetem.';
      return;
    }
  }
  menu();
};

$('remove').onclick = async () => {
  if (!(await ask(`Účet ${userName} i s celým postupem zmizí nadobro.`))) return;
  const { session } = loadAll();
  clearTimeout(timer);
  timer = null;
  await syncing;
  if (cloudOn() && session) {
    try {
      await cloudDelete(session);
    } catch {
      $('problem').textContent = 'Účet se nepodařilo smazat. Zkontroluj internet, odhlas se, znovu se přihlas a zkus to ještě jednou.';
      return;
    }
  }
  const data = loadAll();
  delete data.users[userName];
  delete data.current;
  delete data.session;
  saveAll(data);
  leave();
  $('message').textContent = 'Účet je smazaný.';
};

function leave() {
  stopTest();
  userName = null;
  $('sync').textContent = '';
  $('app').hidden = true;
  $('login').hidden = false;
  $('name').focus();
}

const views = { menu, test: startTest, board, overview, settings };
document.querySelectorAll('[data-view]').forEach(b => (b.onclick = () => views[b.dataset.view]()));

// píše se jen na konci řádku, opravuje se jen mazáním
input.addEventListener('keydown', e => {
  if (e.key === 'Escape') restart();
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Delete', 'Enter'].includes(e.key)) e.preventDefault();
});
input.addEventListener('paste', e => e.preventDefault());
input.addEventListener('drop', e => e.preventDefault());

$('practice').addEventListener('click', () => input.focus());
$('again').onclick = restart;
$('forward').onclick = () => open(current + 1);

// --- tmavý režim ---

function theme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('theme').textContent = dark ? 'Světlý režim' : 'Tmavý režim';
}
$('theme').onclick = () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  localStorage.setItem('psani-theme', dark ? 'dark' : 'light');
  theme(dark);
};
const savedTheme = localStorage.getItem('psani-theme');
theme(savedTheme ? savedTheme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);

$('eye').onclick = () => {
  const hidden = $('password').type === 'password';
  $('password').type = hidden ? 'text' : 'password';
  $('eye').setAttribute('aria-pressed', hidden);
  $('eye').setAttribute('aria-label', hidden ? 'Skrýt heslo' : 'Ukázat heslo');
};

async function start() {
  if (cloudOn()) $('where').textContent = 'Účet funguje na všech počítačích. Heslo aspoň 6 znaků, nepoužívej takové, které máš jinde.';
  const data = loadAll();
  const name = data.current;
  if (!Object.hasOwn(data.users, name ?? '') || (cloudOn() && !data.session)) {
    $('login').hidden = false;
    return;
  }
  // nejdřív stáhnout, co přibylo na jiném počítači; bez internetu se jede z uloženého
  if (cloudOn()) {
    try {
      data.users[name] = mergeUsers(data.users[name], await cloudPull(data.session));
      saveAll(data);
    } catch {
      $('sync').textContent = 'bez připojení, ukládám jen tady';
    }
  }
  enter(name);
}
start();
