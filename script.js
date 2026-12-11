const $ = id => document.getElementById(id);
const input = $('input');

const FINGERS = ['levý malík', 'levý prsteník', 'levý prostředník', 'levý ukazovák', 'palec', 'pravý ukazovák', 'pravý prostředník', 'pravý prsteník', 'pravý malík'];

let userName, user;  // kdo je přihlášený a jeho uložená data
let current = 0;     // číslo lekce
let lines, row;      // řádky textu a na kterém jsme
let prev;            // co bylo v řádku před posledním úhozem
let hits, errors, fixes, time, bad, last;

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

LESSONS.forEach((lesson, i) => {
  const button = document.createElement('button');
  button.append(lesson.name, span('', 'mark'));
  button.onclick = () => open(i);
  const li = document.createElement('li');
  li.append(button);
  $('lessons').append(li);
});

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
      marks();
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
  $('who').textContent = name;
  marks();
  open(user.last);
}

$('logout').onclick = async () => {
  await sync();
  userName = null;
  $('sync').textContent = '';
  const data = loadAll();
  delete data.current;
  delete data.session;
  saveAll(data);
  $('app').hidden = true;
  $('login').hidden = false;
  $('name').focus();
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

function show(id) {
  for (const section of ['practice', 'result', 'overview']) $(section).hidden = section !== id;
  $('keyboard').hidden = id !== 'practice';
}

function open(i) {
  current = i;
  const { name, text } = LESSONS[i];
  lines = splitLines(text);

  // rozdělaná lekce pokračuje tam, kde skončila
  let saved = user.open[name];
  if (!saved || saved.row >= lines.length) saved = { row: 0, typed: '', hits: 0, errors: 0, fixes: 0, time: 0, bad: {} };
  ({ row, hits, errors, fixes, time, bad } = saved);
  input.value = prev = saved.typed;
  last = null;

  // samotné otevření lekce nic neposílá, jinak by starý počítač přebil novější pokrok
  user.last = i;
  keep();
  $('title').textContent = name;
  show('practice');
  document.querySelectorAll('#lessons button').forEach((b, n) => b.classList.toggle('active', n === i));
  render();
  input.focus();
}

function restart() {
  delete user.open[LESSONS[current].name];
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
  $('stats').textContent = `řádek ${row + 1}/${lines.length} · ${speed()} znaků/min · přesnost ${accuracy()} % · chyby ${errors} · mazání ${fixes}`;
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

  // pauzy delší než 5 s se do času nepočítají
  const now = Date.now();
  if (last) time += Math.min(now - last, 5000);
  last = now;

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
    if (row === lines.length - 1) return finish();
    row++;
    input.value = prev = '';
    animate('target', { opacity: [0, 1], transform: ['translateY(14px)', 'none'] });
  }
  user.open[LESSONS[current].name] = { row, typed: prev, hits, errors, fixes, time, bad };
  save();
  render();
}

// --- hodnocení ---

function finish() {
  const name = LESSONS[current].name;
  const result = { date: Date.now(), speed: speed(), accuracy: accuracy(), errors, fixes, bad };
  const runs = (user.done[name] ||= []);
  const tips = advice(result, runs.at(-1));
  runs.push(result);
  if (runs.length > 20) runs.shift();
  delete user.open[name];
  save();
  marks();

  $('grade').textContent = `Známka ${grade(result.accuracy)}`;
  $('summary').textContent = `${result.speed} znaků/min · přesnost ${result.accuracy} % · chyby ${errors} · mazání ${fixes}`;
  list($('tips'), tips);
  show('result');
  $('forward').hidden = current === LESSONS.length - 1;
  ($('forward').hidden ? $('again') : $('forward')).focus();
}

function list(el, texts) {
  el.replaceChildren(...texts.map(text => {
    const li = document.createElement('li');
    li.textContent = text;
    return li;
  }));
}

// známka z nejlepšího pokusu vedle názvu lekce
function marks() {
  document.querySelectorAll('#lessons .mark').forEach((el, i) => {
    const runs = user.done[LESSONS[i].name];
    el.textContent = runs ? grade(Math.max(...runs.map(r => r.accuracy))) : '';
  });
}

function overview() {
  const done = LESSONS.filter(l => user.done[l.name]);
  const allBad = {};
  $('table').replaceChildren(...done.map(({ name }) => {
    const runs = user.done[name];
    for (const run of runs) {
      for (const [ch, n] of Object.entries(run.bad)) allBad[ch] = (allBad[ch] || 0) + n;
    }
    const first = runs[0];
    const latest = runs.at(-1);
    const tr = document.createElement('tr');
    for (const text of [name, runs.length, `${first.speed} → ${latest.speed}`, `${first.accuracy} → ${latest.accuracy} %`, grade(latest.accuracy)]) {
      const td = document.createElement('td');
      td.textContent = text;
      tr.append(td);
    }
    return tr;
  }));

  const tips = [`Hotové lekce: ${done.length} z ${LESSONS.length}.`];
  const weak = worst(allBad, 5);
  if (weak.length) tips.push(`Nejčastěji chybuješ v: ${weak.map(([ch]) => showChar(ch)).join(', ')}.`);
  const poor = done.find(l => grade(user.done[l.name].at(-1).accuracy) > 2);
  const next = LESSONS.find(l => !user.done[l.name]);
  if (poor) tips.push(`Zopakuj si lekci ${poor.name}.`);
  else if (next) tips.push(`Pokračuj lekcí ${next.name}.`);
  else tips.push('Máš hotovo všechno. Teď už jen zrychlovat.');
  list($('totals'), tips);

  $('title').textContent = 'Můj pokrok';
  $('stats').textContent = '';
  show('overview');
}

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
$('progress').onclick = overview;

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
