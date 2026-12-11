// Lekce a rozložení české klávesnice. Texty si klidně přepiš nebo přidej vlastní.

// "learn" = nová písmena v lekci (hlídá je test.js)
const LESSONS = [
  { name: 'F J', learn: 'fj ', text: 'fff jjj fff jjj fjf jfj fj fj jf jf ffj jjf fjfj jfjf jj ff fj jf fjj jff' },
  { name: 'D K', learn: 'dk', text: 'ddd kkk dkd kdk dk kd fd jk fdk jkd fjdk kdjf dj fk kf jd dkfj jfkd' },
  { name: 'S L', learn: 'sl', text: 'sss lll sls lsl sl ls fds jkl sdf lkj sklf dljs slk fls dsl klj sfd ljk' },
  { name: 'A Ů', learn: 'aů', text: 'aaa ůůů fa ja dal sad lak sklad sůl důl kůl ůl klad dala sůl salda daj laskal ladal' },
  { name: 'G H', learn: 'gh', text: 'ggg hhh gh hg had hlad sklad hala gala dlaha hůl hlas hajaj gag saha jaha' },
  { name: 'E I', learn: 'ei', text: 'les led jel sedl jedl lidi kde jak dej si led leje hejl sila fialka sedlak jede' },
  { name: 'R U', learn: 'ru', text: 'ruka kruh drak hrad hra duha uhel rudl ferda jirka judr kufr ruda jaru dar kus' },
  { name: 'T Z', learn: 'tz', text: 'teta zrak tuk list zlatu zastal zetek trus zuzka retez tetuzka hezka ztratil' },
  { name: 'W O', learn: 'wo', text: 'oko kolo sokol zlato jahoda koza lod sklo kotel watt wokar okurka hrozitel' },
  { name: 'V M', learn: 'vm', text: 'mouka voda most dva vlak mrak mlha strom veverka tma domov mrkev slovo moje' },
  { name: 'B N', learn: 'bn', text: 'banka brambor bota nebe okno kniha hrnek sen den noviar sobota buben balon nanuk' },
  { name: 'C a čárka', learn: 'c,', text: 'noc, ovoce, lavice, cibule, ulice, cesta, ocel, slunce, bednice, tac, kec, co' },
  { name: 'P a tečka', learn: 'p.', text: 'pes. sklep. opice. lampa. kapr, pole. strop. park, kopec. papoucek spal. pip.' },
  { name: 'Q X Y a pomlčka', learn: 'qxy-', text: 'taxi, ryby, pyl, mycka, quiz, xylofon, byly jsme tady. maxi-sleva, yetti, aqua' },
  { name: 'ě š č ř', learn: 'ěščř', text: 'děti šije řeka šest čtvrtek keř, věc, myš, tři řešeta, večeře, hřiště, kouř' },
  { name: 'ž ý á í é', learn: 'žýáíé', text: 'žába, život, sýr, máma, líné mléko, říjen, září, dobrý večer, každý týden přijíždí.' },
  { name: 'ú ď ť ň ó', learn: 'úďťňó', text: 'úterý, úkol, loď, buď, ať, chuť, kůň, píseň, daň, móda, gól, ďábel, ťukat, úl.' },
  { name: 'Velká písmena', learn: 'ABCDEFGHIJKLMNOPQRSTUVWXYZČŘŠŽÚÁ', text: 'Adam a Eva. Brno, Praha, Zlín. Honza jede do Ostravy. Čeněk, Řehoř, Šárka a Žofie. Úterý v Ústí.' },
  { name: 'Čísla', learn: '0123456789', text: '111 222 333 444 555 666 777 888 999 000 12 34 56 78 90 V roce 1989 mu bylo 27 let. Vlak jede v 6.45 ze 3. koleje.' },
  { name: 'Interpunkce', learn: '?!:"\'()/%=+_§;°', text: 'Kdo je tam? Pozor! Pozn.: "ano" (ne), 50 %, 2+3=5; 1/2, § 12, 20 °C, jeho_soubor, rock\'n\'roll.' },
  { name: 'Znaky s AltGr', learn: '@#&{}[]<>\\|$€*^~', text: 'jan@mail.cz #1 A&B [1] {x} <p> C:\\data a|b 5 $ 9 € 3*4 2^8 ~5' },
  { name: 'Velký text (finále)', learn: '', text: 'Když se ráno probudím, nejdřív otevřu okno, ať se v pokoji pořádně vyvětrá. Venku je ještě šero, ale už je slyšet, jak někdo startuje auto a jak štěká sousedův pes. Uvařím si čaj, namažu chleba máslem a chvíli jen tak sedím. Když mám čas, přečtu si pár stránek knížky; když ne, vezmu batoh a běžím na autobus. Řidič už mě zná, takže někdy počká, i když dobíhám na poslední chvíli. Říká, že kdo pozdě chodí, ten aspoň trénuje nohy. Cestou přemýšlím, co mě dnes čeká: matematika, čeština a dvě hodiny tělocviku. Nejvíc se těším na to, až budu odpoledne doma. Chci se naučit psát všemi deseti, a tak si každý den aspoň čtvrt hodiny procvičuju prsty. Zpočátku to šlo pomalu, pořád jsem koukal na klávesnici a mazal chyby. Teď už vím, že ukazováky patří na F a J, a ostatní prsty si své místo najdou samy. Až to budu umět pořádně, napíšu úkol za deset minut místo za hodinu. To by přece stálo za to, ne?' },
  { name: 'Anglický text', learn: '', text: 'The quick brown fox jumps over the lazy dog. Practice a little every day, and your fingers will remember where to go. Do not look at the keys; look at the screen, and fix your mistakes.' },
];

// [kód klávesy, bez Shiftu, se Shiftem, s AltGr, prst]  prsty: 0 = levý malík ... 3 = levý ukazovák, 4 = palec, 5 = pravý ukazovák ... 8 = pravý malík
const ROWS = [
  [['Backquote', ';', '°', '`', 0], ['Digit1', '+', '1', '~', 0], ['Digit2', 'ě', '2', '', 1], ['Digit3', 'š', '3', '^', 2], ['Digit4', 'č', '4', '', 3], ['Digit5', 'ř', '5', '', 3], ['Digit6', 'ž', '6', '', 5], ['Digit7', 'ý', '7', '', 5], ['Digit8', 'á', '8', '', 6], ['Digit9', 'í', '9', '', 7], ['Digit0', 'é', '0', '', 8], ['Minus', '=', '%', '', 8], ['Equal', '´', 'ˇ', '', 8], ['Backspace', '⌫', '', '', 8]],
  [['Tab', 'Tab', '', '', 0], ['KeyQ', 'q', 'Q', '\\', 0], ['KeyW', 'w', 'W', '|', 1], ['KeyE', 'e', 'E', '€', 2], ['KeyR', 'r', 'R', '', 3], ['KeyT', 't', 'T', '', 3], ['KeyY', 'z', 'Z', '', 5], ['KeyU', 'u', 'U', '', 5], ['KeyI', 'i', 'I', '', 6], ['KeyO', 'o', 'O', '', 7], ['KeyP', 'p', 'P', '', 8], ['BracketLeft', 'ú', '/', '', 8], ['BracketRight', ')', '(', '', 8]],
  [['CapsLock', 'Caps', '', '', 0], ['KeyA', 'a', 'A', '', 0], ['KeyS', 's', 'S', 'đ', 1], ['KeyD', 'd', 'D', 'Đ', 2], ['KeyF', 'f', 'F', '[', 3], ['KeyG', 'g', 'G', ']', 3], ['KeyH', 'h', 'H', '', 5], ['KeyJ', 'j', 'J', '', 5], ['KeyK', 'k', 'K', 'ł', 6], ['KeyL', 'l', 'L', 'Ł', 7], ['Semicolon', 'ů', '"', '$', 8], ['Quote', '§', '!', 'ß', 8], ['Backslash', '¨', '\'', '', 8]],
  [['ShiftLeft', 'Shift', '', '', 0], ['IntlBackslash', '\\', '|', '', 0], ['KeyZ', 'y', 'Y', '', 0], ['KeyX', 'x', 'X', '#', 1], ['KeyC', 'c', 'C', '&', 2], ['KeyV', 'v', 'V', '@', 3], ['KeyB', 'b', 'B', '{', 3], ['KeyN', 'n', 'N', '}', 5], ['KeyM', 'm', 'M', '', 5], ['Comma', ',', '?', '<', 6], ['Period', '.', ':', '>', 7], ['Slash', '-', '_', '*', 8], ['ShiftRight', 'Shift', '', '', 8]],
  [['Space', 'mezerník', '', '', 4], ['AltRight', 'AltGr', '', '', 4]],
];

const KEYS = ROWS.flat();

// Které klávesy je potřeba zmáčknout pro daný znak. Vrací seznam úhozů, nebo null.
function strokesFor(ch) {
  if (ch === ' ') return [{ code: 'Space' }];
  for (const [code, plain, shift, altgr, finger] of KEYS) {
    if (ch === plain) return [{ code }];
    if (ch === shift) return [{ code, mod: finger < 4 ? 'ShiftRight' : 'ShiftLeft' }];
    if (ch === altgr) return [{ code, mod: 'AltRight' }];
  }
  // háček a čárka se píšou přes "mrtvou" klávesu: nejdřív znaménko, potom písmeno
  const [base, accent] = ch.normalize('NFD');
  const dead = { '\u030C': 'ˇ', '\u0301': '´' }[accent];
  return dead ? [...strokesFor(dead), ...strokesFor(base)] : null;
}

if (typeof module !== 'undefined') module.exports = { LESSONS, strokesFor, splitLines };

// Rozdělí text na řádky po celých slovech. Mezera zůstává na konci řádku.
function splitLines(text, max = 46) {
  const lines = [''];
  for (const word of text.split(/(?<= )/)) {
    if (lines.at(-1) && (lines.at(-1) + word).length > max) lines.push('');
    lines[lines.length - 1] += word;
  }
  return lines;
}
