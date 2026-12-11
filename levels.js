// Z každé skupiny písmen v lessons.js udělá tři úrovně.
// Texty se skládají "náhodně", ale pokaždé stejně, aby šla rozdělaná úroveň dopsat.

const WORDS = `
fík dal sad lak sklad sůl důl kůl klad asfalt skála had hlad hala gala dlaha hůl hlas saha jak jaká kaša
les led jel sedl jedl lidi kde dej leje hejl síla fialka sedlák jede dík lék sál ale ahoj líska
ruka kruh drak hrad hra duha uhel jaro dar kus hrušku sirka rada kára liška důra
teta zrak tuk list zlato tráva zítra trus tetička strach zelí hrát letadlo tady
oko kolo sokol jahoda koza loď sklo okurka koláč slovo doktor sobota
mouka voda most dva vlak mrak mlha strom veverka tma domov mrkev moře máma vlasy
banka brambor bota nebe okno kniha hrnek sen den buben balon nanuk noviny
noc ovoce lavice cibule ulice cesta ocel slunce cukr citron kocour konec
pes sklep opice lampa kapr pole strop park kopec pampeliška pusa pošta
taxi ryby pyl mycka quiz xylofon byly jsme sýr jazyk
děti šije řeka šest čtvrtek keř věc myš tři večeře hřiště kouř česnek švestka
žába život líné mléko říjen září dobrý večer každý týden žízeň přítel zpívá
úterý úkol buď ať chuť kůň píseň daň móda gól ďábel ťukat loďka koník
adam eva brno praha zlín honza ostrava šárka žofie čeněk
`.trim().split(/\s+/);

const isLetter = ch => ch.toLowerCase() !== ch.toUpperCase();

function randomFrom(seed) {
  let state = seed * 7919 + 1;
  const next = () => (state = (state * 48271) % 2147483647) / 2147483647;
  return list => list[Math.floor(next() * list.length)];
}

function drill(pick, fresh, old, marks, length) {
  return Array.from({ length: 22 }, (_, i) => {
    let group = '';
    for (let n = 0; n < length + (i % 2); n++) group += pick(old.length && pick([0, 1, 2]) === 0 ? old : fresh);
    return marks.length && i % 3 === 2 ? group + pick(marks) : group;
  }).join(' ');
}

// slova jen z toho, co už člověk umí
function wordText(pick, learned, fresh, marks) {
  const capitals = fresh.length > 0 && fresh.every(ch => isLetter(ch) && ch === ch.toUpperCase());
  const words = WORDS
    .map(w => (capitals ? w[0].toUpperCase() + w.slice(1) : w))
    .filter(w => [...w].every(ch => learned.includes(ch)))
    .filter(w => capitals || !fresh.length || fresh.some(ch => w.includes(ch)));
  if (words.length < 6) return null;

  let bag = [];
  return Array.from({ length: 22 }, (_, i) => {
    if (!bag.length) bag = [...words];
    const word = bag.splice(bag.indexOf(pick(bag)), 1)[0];
    if (!marks.length || i % 2) return word;
    const mark = pick(marks);
    if (/\d/.test(mark)) return `${word} ${mark}${pick(marks)}`;
    return '.,-?!:;'.includes(mark) ? word + mark : `${word} ${mark}`;
  }).join(' ');
}

function buildLevels(lessons) {
  let learned = ' ';
  return lessons.flatMap((lesson, group) => {
    const first = { id: lesson.name, group, step: 1, label: 'Prsty', text: lesson.text };
    if (!lesson.learn) return [{ ...first, label: 'Text', free: true }];

    const old = [...learned].filter(isLetter);
    learned += lesson.learn;
    const chars = [...lesson.learn].filter(ch => ch !== ' ');
    const letters = chars.filter(isLetter);
    const marks = chars.filter(ch => !isLetter(ch));
    // u čísel a znaků se procvičují samy, u písmen se jen občas přidají
    const fresh = letters.length ? letters : marks;
    const extra = letters.length ? marks : [];
    const pick = randomFrom(group);

    const second = { id: `${lesson.name} 2`, group, step: 2, label: 'Kombinace', text: drill(pick, fresh, old, extra, 2) };
    const words = wordText(pick, learned, letters, marks);
    const third = { id: `${lesson.name} 3`, group, step: 3, label: words ? 'Slova' : 'Delší řady', text: words || drill(pick, fresh, old, extra, 4) };
    return [first, second, third];
  });
}

if (typeof module !== 'undefined') module.exports = { buildLevels };
