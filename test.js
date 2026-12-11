// Spuštění: node test.js
const assert = require('assert');
const { LESSONS, strokesFor, splitLines } = require('./lessons.js');

let learned = '';
LESSONS.forEach((lesson, i) => {
  learned += lesson.learn;
  for (const ch of lesson.text) {
    assert(strokesFor(ch), `${lesson.name}: znak "${ch}" na klávesnici není`);
    // poslední dvě lekce (finále a angličtina) smí všechno
    if (i < LESSONS.length - 2) assert(learned.includes(ch), `${lesson.name}: "${ch}" se ještě neučilo`);
  }
  assert.strictEqual(splitLines(lesson.text).join(''), lesson.text);
});

assert.deepStrictEqual(strokesFor('ď').map(s => s.code), ['Equal', 'KeyD']);
assert.strictEqual(strokesFor('ď')[0].mod, 'ShiftLeft');
assert.strictEqual(strokesFor('z')[0].code, 'KeyY');
assert.strictEqual(strokesFor('@')[0].mod, 'AltRight');
const { stars, unlocked, advice } = require('./progress.js');
assert.strictEqual(stars({ accuracy: 89, speed: 200 }, 0), 0);
assert.strictEqual(stars({ accuracy: 100, speed: 0 }, 0), 1);
assert.strictEqual(stars({ accuracy: 96, speed: 60 }, 0), 2);
assert.strictEqual(stars({ accuracy: 99, speed: 90 }, 0), 3);

const { buildLevels } = require('./levels.js');
const levels = buildLevels(LESSONS);
let known = ' ';
for (const level of levels) {
  const lesson = LESSONS[level.group];
  if (level.step === 1) known += lesson.learn;
  assert(level.text.length > 30, level.id);
  for (const ch of level.text) {
    assert(strokesFor(ch), `${level.id}: "${ch}" na klávesnici není`);
    if (lesson.learn) assert(known.includes(ch), `${level.id}: "${ch}" se ještě neučilo`);
  }
}
assert.strictEqual(new Set(levels.map(l => l.id)).size, levels.length);
assert(unlocked(levels, 0, {}));
assert.deepStrictEqual(levels.filter((_, i) => unlocked(levels, i, {})).map(l => l.id), ['F J', 'Velký text (finále)', 'Anglický text']);
assert(!unlocked(levels, 1, {}));
assert(!unlocked(levels, 1, { 'F J': [{ accuracy: 80, speed: 50 }] }));
assert(unlocked(levels, 1, { 'F J': [{ accuracy: 91, speed: 10 }] }));
const tips = advice({ speed: 90, accuracy: 92, bad: { ř: 4, ' ': 1 } }, { speed: 80, accuracy: 95 });
assert(tips.includes('Procvič si hlavně: ř (4×), mezera (1×).'));
assert(tips.includes('Od minula jsi o 10 znaků/min rychlejší.'));
assert(tips.includes('Přesnost klesla o 3 %.'));
const { mergeUsers } = require('./progress.js');
const doma = { updated: 2, last: 1, done: { 'F J': [{ date: 1 }, { date: 3 }] } };
const skola = { updated: 1, last: 0, done: { 'F J': [{ date: 1 }, { date: 2 }], 'D K': [{ date: 4 }] } };
for (const merged of [mergeUsers(doma, skola), mergeUsers(skola, doma)]) {
  assert.strictEqual(merged.last, 1);
  assert.deepStrictEqual(merged.done['F J'].map(r => r.date), [1, 2, 3]);
  assert.strictEqual(merged.done['D K'].length, 1);
}
assert.strictEqual(mergeUsers(null, skola), skola);
const smazano = { updated: 5, resetAt: 5, last: 0, open: {}, done: {} };
assert.deepStrictEqual(mergeUsers({ ...doma, updated: 9, open: { x: 1 } }, smazano).done, {});
assert.deepStrictEqual(mergeUsers({ ...doma, updated: 9, open: { x: 1 } }, smazano).open, {});
const { streak, dayKey } = require('./progress.js');
const today = new Date(2026, 11, 11, 12);
const ago = n => dayKey(new Date(2026, 11, 11 - n, 12));
assert.strictEqual(ago(0), '2026-12-11');
assert.strictEqual(streak({ days: [ago(0), ago(1), ago(2), ago(4)], done: {} }, today), 3);
assert.strictEqual(streak({ days: [ago(1), ago(2)], done: {} }, today), 2);
assert.strictEqual(streak({ days: [ago(2)], done: {} }, today), 0);
assert.deepStrictEqual(mergeUsers({ updated: 2, days: ['b'], done: {} }, { updated: 1, days: ['a'], done: {} }).days, ['a', 'b']);
assert.deepStrictEqual(mergeUsers({ updated: 2, days: ['a'], done: {} }, { updated: 3, resetAt: 5, days: [], done: {} }).days, []);
const { newBadges, longestStreak, dailyAverages } = require('./progress.js');
const at = (day, speed, errors = 1) => ({ date: new Date(2026, 11, day, 12).getTime(), speed, accuracy: 96, errors });
const psavec = { days: [], done: { 'F J': [at(1, 80), at(2, 100), at(3, 0), at(3, 60), at(8, 90, 0)] } };
assert.strictEqual(longestStreak(psavec), 3);
assert.deepStrictEqual(dailyAverages(psavec).map(p => p.speed), [80, 100, 60, 90]);
assert.deepStrictEqual(newBadges(psavec, levels).map(b => b.id), ['first', 'streak3', 'speed100', 'clean']);
assert.deepStrictEqual(newBadges(psavec, levels), []);
const { compareScores } = require('./progress.js');
const s = (name, speed, accuracy, date) => ({ name, speed, accuracy, date });
assert.deepStrictEqual([s('d', 100, 95, 2), s('c', 100, 95, 1), s('b', 100, 99, 3), s('a', 120, 90, 4)].sort(compareScores).map(x => x.name), ['a', 'b', 'c', 'd']);
const { ORDERS } = require('./progress.js');
const three = [s('x', 90, 99, 1), s('y', 120, 91, 2), s('z', 100, 95, 3)];
const names = order => [...three].sort(ORDERS[order]).map(r => r.name).join('');
assert.deepStrictEqual([names('speed'), names('accuracy'), names('date')], ['yzx', 'xzy', 'zyx']);
console.log('OK');
