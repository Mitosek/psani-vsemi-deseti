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
const { grade, advice } = require('./progress.js');
assert.strictEqual(grade(100), 1);
assert.strictEqual(grade(50), 5);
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
console.log('OK');
