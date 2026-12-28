// Add a game: copy one line, change the words and the banner picture (96 x 54 pixels).
const GAMES = [
  { id: 'quiz', title: 'Big Brain Board', desc: 'Pick a tile, answer, argue about points.', min: 3, max: 12, art: '/art/quiz.png',
    settings: [
      { key: 'mode', tab: 'players', type: 'choice', label: 'Play as', help: 'Teams share one score.', options: [['solo', 'Solo'], ['teams', 'Teams']], def: 'solo', say: v => v === 'teams' ? 'Teams' : 'Solo' },
      { key: 'teams', tab: 'players', type: 'number', label: 'Number of teams', help: 'Players pick their team in the lobby.', min: 2, max: 4, def: 2, when: get => get('mode') === 'teams' },
      { key: 'host', tab: 'players', type: 'player', label: 'Game host', help: 'Asks the questions and runs the board. Does not play along.' },
      { key: 'screen', tab: 'extras', type: 'toggle', label: 'Big screen', help: 'A TV shows the board, the questions and the scores. Phones become buzzers.', def: false, say: v => v ? 'Big screen' : '' },
      { key: 'answer', tab: 'answers', type: 'choice', label: 'Who answers', help: '', options: [['first', 'Fastest buzzer'], ['picker', 'Tile picker']], def: 'first', helps: { first: 'On buzzer questions, whoever buzzes first.', picker: 'Whoever picked the tile has to answer it. You can still open the buzzers after that.' } },
      { key: 'spam', tab: 'answers', type: 'choice', label: 'Buzzing', help: '', options: [['once', 'Once'], ['free', 'No limit']], def: 'once', helps: { once: 'One buzz per question, until the game host reopens the buzzers.', free: 'Wrong guessers can buzz again right away.' } },
      { key: 'time', tab: 'answers', type: 'choice', label: 'Time limit', help: 'Starts when the question is shown. A question can have its own.', options: [['0', 'Off'], ['15', '15 sec'], ['30', '30 sec'], ['60', '60 sec']], def: '30', say: v => v === '0' ? 'No time limit' : v + ' sec' },
      { key: 'minus', tab: 'points', type: 'choice', label: 'Wrong answers', help: 'What a wrong answer costs.', options: [['none', 'No minus'], ['half', 'Half'], ['full', 'Full']], def: 'half', say: v => ({ none: 'No minus points', half: 'Wrong costs half', full: 'Wrong costs full' })[v] },
      { key: 'below', tab: 'points', type: 'toggle', label: 'Scores below 0', help: 'Off means nobody drops under 0.', def: true },
      { key: 'bonus', tab: 'points', type: 'choice', label: 'Bonus tiles', help: 'Hidden on every board: double points, steals and free guesses.', options: [['0', 'Off'], ['2', '2'], ['4', '4'], ['6', '6']], def: '2', say: v => v === '0' ? '' : v + ' bonus tiles' },
      { key: 'react', tab: 'extras', type: 'toggle', label: 'Reactions', help: 'Players can send hearts, laughs and boos during the game.', def: true },
      { key: 'final', tab: 'quiz', type: 'toggle', label: 'Final question', help: 'After the last board, everyone secretly bets points on one last question.', def: true, say: v => v ? 'Final bet' : 'No final bet' }
    ] },

];
const CODE = 'X7K2P', LINK = 'mysite.com/join/X7K2P', MAX = 12;
const ERRORS = [
  'Nope. That party only exists in your head.',
  'We knocked. A confused raccoon answered.',
  'Wrong code. Did your cat type that?',
  'So close! Actually, no. Not close at all.'
];
const CAST = {
  Mochi: ['blob', 'pink', 'happy', 'none'], Bean: ['drop', 'mint', 'grin', 'sprout'],
  Zuzu: ['cat', 'yellow', 'cool', 'bow'], Pip: ['toast', 'sky', 'derp', 'party']
};
const ART = {"bodies":{"blob":".......###/.....#####/....######/...#######/..########/..########/..########/.#########/.#########/.#########/.#########/.#########/..########/...#######/...####.../...####...","cat":".###....../.####...../.#####.###/.#########/.#########/.#########/.#########/.#########/.#########/.#########/.#########/..########/..########/...#######/...####.../...####...","ghost":".......###/.....#####/....######/...#######/...#######/..########/..########/..########/..########/..########/..########/..########/..########/..########/..#####.##/...###...#","toast":"...#######/.#########/.#########/.#########/.#########/..########/..########/..########/..########/..########/..########/..########/..########/..########/...####.../...####...","drop":".........#/........##/.......###/......####/.....#####/....######/...#######/..########/.#########/.#########/.#########/.#########/..########/...#######/...####.../...####...","bear":"..###...../.#####..../.#########/.#########/..########/..########/..########/.#########/.#########/.#########/.#########/.#########/..########/...#######/...####.../...####..."},"colors":{"pink":["#FF7DB4","#D9488A","#FFB3D3"],"mint":["#4FE3B4","#22A885","#A8F7DC"],"yellow":["#FFD23F","#E09A1C","#FFECA0"],"sky":["#5CC8FF","#2F8FDB","#B0E6FF"],"orange":["#FF9A4D","#D9661F","#FFC896"],"violet":["#B084FF","#7D4FDB","#D9C2FF"]},"faces":{"happy":".WW......WW./WWWW....WWWW/WKKW....WKKW/WKKW....WKKW/.WW.KKKK.WW./P...KRRK...P/....KKKK....","derp":".WWW....WWW./WWWWW..WWWWW/WKKWW..WWWWW/WKKWW..WWKKW/.WWW....WKK./...KKKKKK.../......RR....","cool":"............/KKKKKKKKKKKK/KWKKK..KWKKK/KKKKK..KKKKK/.KKK....KKK./............/...KKKKKK...","grin":"............/.KK......KK./KKKK....KKKK/K..K....K..K/.KKKKKKKKKK./.KWWKWWKWWK./..KKKKKKKK..","cyclops":"....WWWW..../...WWWWWW.../...WWKKWW.../...WWKKWW.../....WWWW..../..K......K../...KKKKKK...","gasp":".WW......WW./WWWW....WWWW/WKWW....WWKW/WWWW....WWWW/.WW..KK..WW./P...KRRK...P/....KRRK....","grump":"KK........KK/.KKK....KKK./.WKW....WKW./.WWW....WWW./............/...KKKKKK.../..K......K.."},"hats":{"none":"","party":".....WW...../.....PP...../....KYYK..../....KPPK..../...KYYYYK.../...KPPPPK.../..KYYYYYYK../..KKKKKKKK..","beanie":".....WW...../....WWWW..../..KKKKKKKK../.KRRRRRRRRK./.KRRRRRRRRK./KWWWWWWWWWWK/KKKKKKKKKKKK","prop":".RRRR..BBBB./....RKKB..../.....KK...../..KKKKKKKK../.KYYBBYYBBK./.KYYBBYYBBK./KKKKKKKKKKKK","sprout":".KKK...KKK../KGGGK.KGGGK./.KGGGKGGGK../..KKGGGKK.../....KGK...../....KGK.....","pot":"....KKKK..../.KKKKKKKKKK./.KSSWSSSSsK./.KSSWSSSSsK./.KSSSSSSSsK./KKKKKKKKKKKK","bow":"............/.KKK....KKK./KPPPKKKKPPPK/KPPPPKKPPPPK/KPPPKKKKPPPK/.KKK....KKK.","top":"...KKKKKKKK.../...KDDDDDDK.../...KDVDDDDK.../...KDVDDDDK.../...KDDDDDDK.../...KRRRRRRK.../...KRRRRRRK.../KKKKKKKKKKKKKK/KDDDDDDDDDDDDK/KKKKKKKKKKKKKK","cowboy":"......KK..KK....../....KKNNKKNNKK..../....KNNNNNNNNK..../....KNONNNNNNK..../KK..KNNNNNNNNK..KK/KNK.KRRRRRRRRK.KNK/KNNKKKKKKKKKKKKNNK/.KNNNNNNNNNNNNNNK./..KKKKKKKKKKKKKK..","wizard":"......KVVK..../.....KVVVK..../.....KVYVK..../....KVVVVK..../....KVVVVVK.../...KVVVVYVK.../...KVYVVVVVK../..KYYYYYYYYYK./KKKKKKKKKKKKKK/KVVVVVVVVVVVVK/KKKKKKKKKKKKKK","pirate":".....KKKKKK...../...KKDDDDDDKK.../..KDDDWWWWDDDK../.KDDDWKWWKWDDDK./KDDDDWWWWWWDDDDK/KDDDDDWKWKDDDDDK/KYYYYYYYYYYYYYYK/KKKKKKKKKKKKKKKK","chef":"..KKK.KKK.KK../.KWWWKWWWKWWK./KWWWWWWWWWWWSK/KWWWWWWWWWWWSK/.KWWWWWWWWWSK./..KWSWWSWWSK../..KWSWWSWWSK../..KWWWWWWWSK../..KKKKKKKKKK..","viking":"KK............KK/KWK..KKKKKK..KWK/KWK.KSSYYSSK.KWK/KWWKSWSYYSSsKWWK/.KWKSWSYYSSsKWK./..KKSSSYYSSsKK../...KYYYYYYYYK.../...KKKKKKKKKK...","phones":"....KKKKKKKKKK..../..KKPPPPPPPPPPKK../.KPPKKKKKKKKKKPPK./.KPK..........KPK./KKKK..........KKKK/KYYK..........KYYK/KYYK..........KYYK/KYYK..........KYYK/KKKK..........KKKK","halo":"..KKKKKKKK../.KYYYYYYYYK./KYYKKKKKKYYK/.KYYYYYYYYK./..KKKKKKKK../............/............/............","cone":"....KKKK..../....KOOK..../...KOOOOK.../...KWWWWK.../...KWWWWK.../..KOOOOOOK../..KOOOOOOK../.KWWWWWWWWK./KKKKKKKKKKKK/KOOOOOOOOOOK/KKKKKKKKKKKK","duck":"....KKKK....../...KYYYYK...../...KYKYYK...../KKKKYYYYK..KK./KOOOYYYYKKKYYK/.KKKYYYYYYYYYK/...KYYYYYYYYYK/...KYYYYYYYYK./....KKKKKKKK.."},"ch":{"K":"#2A1248","W":"#FFFFFF","Y":"#FFD23F","P":"#FF5FA2","M":"#4FE3B4","B":"#5CC8FF","R":"#F2383F","G":"#5FCB3F","S":"#C9CBE8","s":"#8388B8","N":"#8A5230","V":"#9B5CFF","O":"#FF8A3D","D":"#1B1440"}};
const cache = {};
function draw(look) {
  const key = look.join();
  if (cache[key]) return cache[key];
  const [body, color, face, hat] = look, INK = '#2A1248', oy = 9, by = {};
  const g = Array.from({ length: 25 }, () => Array(20).fill(null));
  const m = ART.bodies[body].split('/').map(r => r + [...r].reverse().join(''));
  const on = (x, y) => x >= 0 && x < 20 && y >= 0 && y < 16 && m[y][x] === '#';
  const [base, dark, light] = ART.colors[color];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 20; x++) if (on(x, y)) {
    const inside = on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1);
    g[y + oy][x] = !inside ? INK : (!on(x + 2, y) || !on(x, y + 2) || (y > 10 && y < 14 && !on(x, y + 3))) ? dark
      : ((!on(x - 2, y) && y < 9) || (!on(x, y - 2) && x < 9)) ? light : base;
  }
  const stamp = (rows, top) => rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.' && g[top + y]) g[top + y][x + (20 - r.length) / 2] = ART.ch[c]; }));
  stamp(ART.faces[face].split('/'), oy + (body === 'drop' ? 6 : 5) - (body === 'ghost' || body === 'toast' ? 1 : 0));
  const h = ART.hats[hat] ? ART.hats[hat].split('/') : [];
  stamp(h, oy + ({ drop: 3, cat: 3, bear: 3 }[body] || 1) + (hat === 'phones' ? 5 : 0) - h.length + 1);
  g.forEach((r, y) => { for (let x = 0; x < 20;) { const c = r[x]; let n = 1; while (x + n < 20 && r[x + n] === c) n++; if (c) by[c] = (by[c] || '') + 'M' + x + ' ' + y + 'h' + n + 'v1h-' + n + 'z'; x += n; } });
  return cache[key] = Object.keys(by).map(f => ({ f, d: by[f] }));
}

// Quiz data: a quiz holds 1 to 5 boards, each with its own columns and rows.
const LIM = { boards: 5, cols: [1, 8], rows: [1, 8] };
const mk = cats => ({ cols: Object.keys(cats).length, rows: Object.values(cats)[0].length, cats: Object.keys(cats).map(name => ({ name, cells: cats[name].map(([q, a], r) => ({ q, a, p: (r + 1) * 100 })) })) });
const fit = b => { for (let c = 0; c < b.cols; c++) { b.cats[c] = b.cats[c] || { name: '', cells: [] }; for (let r = 0; r < b.rows; r++) b.cats[c].cells[r] = b.cats[c].cells[r] || { q: '', a: '', p: (r + 1) * 100 }; } return b; };
const blank = () => fit({ cols: 5, rows: 5, cats: [] });
const copyOf = o => JSON.parse(JSON.stringify(o));
const filled = b => { let n = 0; for (let c = 0; c < b.cols; c++) for (let r = 0; r < b.rows; r++) if (b.cats[c].cells[r].q.trim()) n++; return n; };
// A fair shuffle: every order is equally likely.
const mixUp = list => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const clueBoards = q => q.boards.map((b, i) => b.cats.slice(0, b.cols).some(c => c.cells.slice(0, b.rows).some(t => needsTeams(t) && t.q.trim())) ? i + 1 : 0).filter(Boolean);
const infoOf = q => plural(q.boards.length, 'board') + ', ' + plural(q.boards.reduce((n, b) => n + filled(b), 0) + (hasLast(q) ? 1 : 0), 'question');
// The final question is played once, after the last board. Everyone answers it, so it has no buzzer.
const newEx = () => ({ q: '', a: '', p: 0 });
const newLast = () => ({ topic: '', q: '', a: '', p: 0, all: true });
const hasLast = q => !!q.last && !!q.last.q.trim();
const num = n => n < 0 ? '\u2212' + -n : '' + n;
const SNACKS = mk({
  Cheese: [['Which cheese is famous for its holes?', 'Swiss cheese'], ['Which cheese goes on a Margherita pizza?', 'Mozzarella'], ['Which squeaky cheese comes from Cyprus?', 'Halloumi']],
  Sweets: [['Which bean is chocolate made from?', 'The cocoa bean'], ['What makes gummy bears chewy?', 'Gelatin'], ['What is cotton candy made of?', 'Sugar']],
  Drinks: [['What fruit is cider made from?', 'Apples'], ['Matcha is a powder made from what?', 'Green tea leaves'], ['What are the pearls in bubble tea made of?', 'Tapioca']]
});
const SAVED = [
  { id: 'a', name: 'Useless Knowledge', boards: [mk({
    Animals: [['What animal is this supposed to be?', 'A horse. Allegedly.'], ['What is a group of lions called?', 'A pride'], ['Which bird can fly backwards?', 'The hummingbird'], ['What shape is wombat poop?', 'A cube'], ['How many hearts does an octopus have?', 'Three']],
    Food: [['What fruit is wine made from?', 'Grapes'], ['What is hummus mostly made of?', 'Chickpeas'], ['Which nut is in marzipan?', 'Almond'], ['Which spice comes from crocus flowers?', 'Saffron'], ['Which bean is tempeh made from?', 'The soybean']],
    Space: [['Which planet is closest to the Sun?', 'Mercury'], ['Which one is the Red Planet?', 'Mars'], ['What is our biggest planet?', 'Jupiter'], ['Which planet spins on its side?', 'Uranus'], ['Which big galaxy is closest to ours?', 'Andromeda']],
    Places: [['What is the capital of Japan?', 'Tokyo'], ['Which continent is the coldest?', 'Antarctica'], ['Which ocean is the biggest?', 'The Pacific'], ['What is the capital of Australia?', 'Canberra'], ['Name a country that hosted the Olympics.', 'France']],
    'Your body': [['How many teeth are in a full adult set?', '32'], ['What is your largest organ?', 'Your skin'], ['Where is your smallest bone?', 'In your ear'], ['How many bones does an adult have?', '206'], ['What does sternutation mean?', 'Sneezing']]
  }), copyOf(SNACKS)] },
  { id: 'b', name: 'Snack Attack', boards: [copyOf(SNACKS)] },
  { id: 'c', name: 'Team Night', boards: [mk({ 'Describe it': [['What is it?', 'A pineapple'], ['What is it?', 'A volcano'], ['Who is it?', 'A pirate']], Sweets: copyOf(SNACKS).cats[1].cells.map(t => [t.q, t.a]), Drinks: copyOf(SNACKS).cats[2].cells.map(t => [t.q, t.a]) })] }
];
['Describe a pineapple. Three words max!', 'Describe a volcano without saying "hot".', 'Describe a pirate in one word.'].forEach((w, r) => Object.assign(SAVED[2].boards[0].cats[0].cells[r], { pair: true, w }));
[[0, 3], [3, 3], [4, 0]].forEach(([c, r]) => { SAVED[0].boards[0].cats[c].cells[r].all = true; });
SAVED[0].boards[0].cats[0].cells[0].m = { k: 'pic', u: '/art/doodle.png', n: 'terrible-horse.png' };
const LET = 'ABCDEF';
SAVED[0].boards[0].cats[0].ex = { q: 'Which animal says moo?', a: 'A cow', p: 0 };
SAVED[0].boards[0].cats[1].ex = { q: 'What color is a tomato?', a: '', p: 0, color: true, hex: '#E5341F', hsl: { h: 6, s: 79, l: 51 } };
SAVED[0].boards[0].cats[2].ex = { q: 'Which one is in space?', a: '', p: 0, mc: true, opts: ['The Moon', 'My couch', 'Belgium'], ok: 0 };
SAVED[0].last = { topic: 'Sharks', q: 'How many bones does a shark have?', a: 'Zero', p: 0, all: true };
SAVED[2].boards[0].cats[1].cells[0].team = true; SAVED[2].boards[0].cats[2].cells[2].team = true;
Object.assign(SAVED[2].boards[0].cats[1].cells[1], { q: 'Name a sweet that everyone likes.', a: '', match: true }); Object.assign(SAVED[2].boards[0].cats[2].cells[0], { q: 'Name a hot drink.', a: '', match: true });
SAVED[2].boards[0].cats[1].ex = { q: 'Name a color.', a: '', p: 0, match: true };
SAVED[2].last = { topic: 'Teamwork', q: 'How many players are in a football team on the field?', a: 'Eleven', p: 0, all: true };
SAVED[1].last = { topic: 'Sushi', q: 'What is most wasabi outside Japan really made of?', a: 'Horseradish', p: 0, all: true };
Object.assign(SAVED[0].boards[0].cats[2].cells[2], { mc: true, opts: ['Saturn', 'Jupiter', 'Neptune', 'Earth'], ok: 1, hints: ['It has a giant red spot.'] });
Object.assign(SAVED[0].boards[0].cats[1].cells[3], { mc: true, opts: ['Paprika', 'Turmeric', 'Saffron', 'Cinnamon'], ok: 2 });
Object.assign(SAVED[0].boards[0].cats[3].cells[4], { hints: ['The Eiffel Tower stands there.', 'They speak French.', 'The capital is Paris.'] });
Object.assign(SAVED[0].boards[0].cats[0].cells[2], { hints: ['It is tiny.', 'Its wings hum.'] });
Object.assign(SAVED[0].boards[0].cats[1].cells[4], { q: 'What color is banana yellow?', a: '', color: true, hex: '#FFE135', hsl: { h: 51, s: 100, l: 60 } });
const hexOf = ({ h, s, l }) => { const a = s / 100 * Math.min(l, 100 - l) / 100, f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return ('#' + f(0) + f(8) + f(4)).toUpperCase(); };
const rgbOf = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) / 255);
const hslOf = x => { const [r, g, b] = rgbOf(x), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2; let h = 0; if (d) h = hi === r ? (g - b) / d % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: Math.round((h * 60 + 360) % 360), s: d ? Math.round(100 * d / (1 - Math.abs(2 * l - 1))) : 0, l: Math.round(l * 100) }; };
// Compares two colors the way eyes do (OKLab), so "closest" means closest to look at.
const labOf = x => { const [r, g, b] = rgbOf(x).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), L = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), M = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), S = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * L + 0.793617785 * M - 0.0040720468 * S, 1.9779984951 * L - 2.428592205 * M + 0.4505937099 * S, 0.0259040371 * L + 0.7827717662 * M - 0.808675766 * S]; };
const gap = (a, b) => { const p = labOf(a), q = labOf(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const match = (a, b) => a === b ? 100 : Math.min(99, Math.max(0, Math.round(100 * (1 - gap(a, b) / 0.3))));
const inkOn = x => labOf(x)[0] > 0.62 ? '#2A1248' : '#FFFFFF';
const needsTeams = t => !!(t.pair || t.team || t.match);
// "The Pizza!" and "pizza" count as the same word. For anything trickier the game host has the last word.
const wordOf = t => (t || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\u00df/g, 'ss').trim().replace(/^(the|a|an)\s+/, '').replace(/[^\p{L}\p{N}]/gu, '');
const typeOf = t => t.match ? 'match' : t.team ? 'team' : t.pair ? 'pair' : t.color ? 'color' : t.mc ? 'mc' : t.all ? 'all' : 'buzz';
const rightOf = t => t.color ? t.hex : t.mc ? (t.opts || [])[t.ok] || '' : t.a;
const hintsOf = t => (t.hints || []).filter(h => h.trim());
const BON = { x2: ['Double points!', 'This tile is worth twice as much.'], steal: ['Steal!', 'Answer right and take points from someone else too.'], safe: ['Free guess!', 'A wrong answer costs nothing.'] };
const BUZZ = [[660, 880], [330, 220, 330], [990, 740, 990], [440, 554, 659], [220, 440], [784, 392, 784], [523, 1046], [294, 370, 294, 370], [880, 660, 440], [262, 262, 523], [1175, 1175], [494, 622, 740]];
const SOUNDS = { wrong: [[[220, 0, .16], [165, .17, .3]], 'sawtooth'], open: [[[392, 0, .07], [523, .07, .1]], 'triangle', .1], show: [[[587, 0, .08], [880, .08, .14]], 'triangle', .1], pick: [[[700, 0, .06]], 'triangle', .1], tick: [[[1100, 0, .04]], 'square', .035],
  bonus: [[[523, 0, .07], [659, .07, .07], [784, .14, .07], [1046, .21, .07], [1318, .28, .22]]], steal: [[[880, 0, .07], [740, .08, .07], [622, .16, .07], [523, .24, .2]], 'sawtooth'], win: [[[196, .2, .12], [196, .4, .12], [262, 1.2, .12], [262, 1.4, .12], [392, 2.4, .14], [523, 2.55, .14], [659, 2.7, .14], [784, 2.85, .3], [659, 3.2, .12], [784, 3.35, .6]]] };
const CONF = Array.from({ length: 36 }, (_, i) => ({ st: { left: (i * 37 % 100) + '%', background: ['#FFD23F', '#FF7AB5', '#4FE3B4', '#7DD3FF', '#FF8A3D'][i % 5], animationDelay: 2.6 + (i * 13 % 20) / 10 + 's', width: 8 + i % 3 * 4 + 'px', height: 8 + i % 2 * 6 + 'px' } }));
const REACT = [{"label":"Love","c":"#FF5C93","d":"M1 0h1v1h-1zM2 0h1v1h-1zM3 0h1v1h-1zM6 0h1v1h-1zM7 0h1v1h-1zM8 0h1v1h-1zM0 1h1v1h-1zM1 1h1v1h-1zM2 1h1v1h-1zM3 1h1v1h-1zM4 1h1v1h-1zM6 1h1v1h-1zM7 1h1v1h-1zM8 1h1v1h-1zM9 1h1v1h-1zM10 1h1v1h-1zM0 2h1v1h-1zM1 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM5 2h1v1h-1zM6 2h1v1h-1zM7 2h1v1h-1zM8 2h1v1h-1zM9 2h1v1h-1zM10 2h1v1h-1zM0 3h1v1h-1zM1 3h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM5 3h1v1h-1zM6 3h1v1h-1zM7 3h1v1h-1zM8 3h1v1h-1zM9 3h1v1h-1zM10 3h1v1h-1zM1 4h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM5 4h1v1h-1zM6 4h1v1h-1zM7 4h1v1h-1zM8 4h1v1h-1zM9 4h1v1h-1zM2 5h1v1h-1zM3 5h1v1h-1zM4 5h1v1h-1zM5 5h1v1h-1zM6 5h1v1h-1zM7 5h1v1h-1zM8 5h1v1h-1zM3 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM7 6h1v1h-1zM4 7h1v1h-1zM5 7h1v1h-1zM6 7h1v1h-1zM5 8h1v1h-1z"},{"label":"Haha","c":"#FFD23F","d":"M2 0h1v1h-1zM3 0h1v1h-1zM4 0h1v1h-1zM5 0h1v1h-1zM6 0h1v1h-1zM7 0h1v1h-1zM8 0h1v1h-1zM1 1h1v1h-1zM2 1h1v1h-1zM3 1h1v1h-1zM4 1h1v1h-1zM5 1h1v1h-1zM6 1h1v1h-1zM7 1h1v1h-1zM8 1h1v1h-1zM9 1h1v1h-1zM0 2h1v1h-1zM1 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM6 2h1v1h-1zM7 2h1v1h-1zM9 2h1v1h-1zM10 2h1v1h-1zM0 3h1v1h-1zM2 3h1v1h-1zM4 3h1v1h-1zM6 3h1v1h-1zM8 3h1v1h-1zM10 3h1v1h-1zM0 4h1v1h-1zM1 4h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM5 4h1v1h-1zM6 4h1v1h-1zM7 4h1v1h-1zM8 4h1v1h-1zM9 4h1v1h-1zM10 4h1v1h-1zM0 5h1v1h-1zM1 5h1v1h-1zM9 5h1v1h-1zM10 5h1v1h-1zM0 6h1v1h-1zM1 6h1v1h-1zM9 6h1v1h-1zM10 6h1v1h-1zM0 7h1v1h-1zM1 7h1v1h-1zM2 7h1v1h-1zM8 7h1v1h-1zM9 7h1v1h-1zM10 7h1v1h-1zM1 8h1v1h-1zM2 8h1v1h-1zM3 8h1v1h-1zM4 8h1v1h-1zM5 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM9 8h1v1h-1zM2 9h1v1h-1zM3 9h1v1h-1zM4 9h1v1h-1zM5 9h1v1h-1zM6 9h1v1h-1zM7 9h1v1h-1zM8 9h1v1h-1z"},{"label":"Wow","c":"#7DD3FF","d":"M2 0h1v1h-1zM3 0h1v1h-1zM4 0h1v1h-1zM5 0h1v1h-1zM6 0h1v1h-1zM7 0h1v1h-1zM8 0h1v1h-1zM1 1h1v1h-1zM2 1h1v1h-1zM3 1h1v1h-1zM4 1h1v1h-1zM5 1h1v1h-1zM6 1h1v1h-1zM7 1h1v1h-1zM8 1h1v1h-1zM9 1h1v1h-1zM0 2h1v1h-1zM1 2h1v1h-1zM2 2h1v1h-1zM5 2h1v1h-1zM8 2h1v1h-1zM9 2h1v1h-1zM10 2h1v1h-1zM0 3h1v1h-1zM1 3h1v1h-1zM2 3h1v1h-1zM5 3h1v1h-1zM8 3h1v1h-1zM9 3h1v1h-1zM10 3h1v1h-1zM0 4h1v1h-1zM1 4h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM5 4h1v1h-1zM6 4h1v1h-1zM7 4h1v1h-1zM8 4h1v1h-1zM9 4h1v1h-1zM10 4h1v1h-1zM0 5h1v1h-1zM1 5h1v1h-1zM2 5h1v1h-1zM3 5h1v1h-1zM7 5h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM10 5h1v1h-1zM0 6h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM8 6h1v1h-1zM9 6h1v1h-1zM10 6h1v1h-1zM0 7h1v1h-1zM1 7h1v1h-1zM2 7h1v1h-1zM8 7h1v1h-1zM9 7h1v1h-1zM10 7h1v1h-1zM1 8h1v1h-1zM2 8h1v1h-1zM3 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM9 8h1v1h-1zM2 9h1v1h-1zM3 9h1v1h-1zM4 9h1v1h-1zM5 9h1v1h-1zM6 9h1v1h-1zM7 9h1v1h-1zM8 9h1v1h-1z"},{"label":"Fire","c":"#FF8A3D","d":"M5 0h1v1h-1zM4 1h1v1h-1zM5 1h1v1h-1zM4 2h1v1h-1zM5 2h1v1h-1zM6 2h1v1h-1zM9 2h1v1h-1zM2 3h1v1h-1zM4 3h1v1h-1zM5 3h1v1h-1zM6 3h1v1h-1zM7 3h1v1h-1zM9 3h1v1h-1zM10 3h1v1h-1zM1 4h1v1h-1zM2 4h1v1h-1zM4 4h1v1h-1zM5 4h1v1h-1zM6 4h1v1h-1zM7 4h1v1h-1zM8 4h1v1h-1zM9 4h1v1h-1zM10 4h1v1h-1zM1 5h1v1h-1zM2 5h1v1h-1zM3 5h1v1h-1zM4 5h1v1h-1zM5 5h1v1h-1zM6 5h1v1h-1zM7 5h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM10 5h1v1h-1zM0 6h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM3 6h1v1h-1zM6 6h1v1h-1zM7 6h1v1h-1zM8 6h1v1h-1zM9 6h1v1h-1zM10 6h1v1h-1zM0 7h1v1h-1zM1 7h1v1h-1zM2 7h1v1h-1zM7 7h1v1h-1zM8 7h1v1h-1zM9 7h1v1h-1zM10 7h1v1h-1zM0 8h1v1h-1zM1 8h1v1h-1zM2 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM9 8h1v1h-1zM1 9h1v1h-1zM2 9h1v1h-1zM7 9h1v1h-1zM8 9h1v1h-1zM2 10h1v1h-1zM3 10h1v1h-1zM4 10h1v1h-1zM5 10h1v1h-1zM6 10h1v1h-1zM7 10h1v1h-1z"},{"label":"Clap","c":"#4FE3B4","d":"M3 0h1v1h-1zM6 0h1v1h-1zM9 0h1v1h-1zM0 1h1v1h-1zM4 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM11 1h1v1h-1zM1 2h1v1h-1zM10 2h1v1h-1zM4 3h1v1h-1zM6 3h1v1h-1zM8 3h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM5 4h1v1h-1zM6 4h1v1h-1zM7 4h1v1h-1zM8 4h1v1h-1zM10 4h1v1h-1zM3 5h1v1h-1zM4 5h1v1h-1zM5 5h1v1h-1zM6 5h1v1h-1zM7 5h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM10 5h1v1h-1zM3 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM7 6h1v1h-1zM8 6h1v1h-1zM9 6h1v1h-1zM10 6h1v1h-1zM3 7h1v1h-1zM4 7h1v1h-1zM5 7h1v1h-1zM6 7h1v1h-1zM7 7h1v1h-1zM8 7h1v1h-1zM9 7h1v1h-1zM10 7h1v1h-1zM4 8h1v1h-1zM5 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM9 8h1v1h-1zM5 9h1v1h-1zM6 9h1v1h-1zM7 9h1v1h-1zM8 9h1v1h-1zM5 10h1v1h-1zM6 10h1v1h-1zM7 10h1v1h-1zM8 10h1v1h-1z"},{"label":"Boo","c":"#C9B4FF","d":"M3 0h1v1h-1zM4 0h1v1h-1zM5 0h1v1h-1zM6 0h1v1h-1zM7 0h1v1h-1zM2 1h1v1h-1zM3 1h1v1h-1zM4 1h1v1h-1zM5 1h1v1h-1zM6 1h1v1h-1zM7 1h1v1h-1zM8 1h1v1h-1zM1 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM5 2h1v1h-1zM6 2h1v1h-1zM7 2h1v1h-1zM8 2h1v1h-1zM9 2h1v1h-1zM1 3h1v1h-1zM2 3h1v1h-1zM5 3h1v1h-1zM8 3h1v1h-1zM9 3h1v1h-1zM1 4h1v1h-1zM2 4h1v1h-1zM5 4h1v1h-1zM8 4h1v1h-1zM9 4h1v1h-1zM1 5h1v1h-1zM2 5h1v1h-1zM3 5h1v1h-1zM4 5h1v1h-1zM5 5h1v1h-1zM6 5h1v1h-1zM7 5h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM3 6h1v1h-1zM4 6h1v1h-1zM6 6h1v1h-1zM7 6h1v1h-1zM8 6h1v1h-1zM9 6h1v1h-1zM1 7h1v1h-1zM2 7h1v1h-1zM3 7h1v1h-1zM7 7h1v1h-1zM8 7h1v1h-1zM9 7h1v1h-1zM1 8h1v1h-1zM2 8h1v1h-1zM3 8h1v1h-1zM4 8h1v1h-1zM5 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM9 8h1v1h-1zM1 9h1v1h-1zM2 9h1v1h-1zM3 9h1v1h-1zM4 9h1v1h-1zM5 9h1v1h-1zM6 9h1v1h-1zM7 9h1v1h-1zM8 9h1v1h-1zM9 9h1v1h-1zM1 10h1v1h-1zM2 10h1v1h-1zM4 10h1v1h-1zM5 10h1v1h-1zM7 10h1v1h-1zM8 10h1v1h-1z"},{"label":"Question mark","c":"#FFFFFF","d":"M3 0h1v1h-1zM4 0h1v1h-1zM5 0h1v1h-1zM6 0h1v1h-1zM7 0h1v1h-1zM8 0h1v1h-1zM2 1h1v1h-1zM3 1h1v1h-1zM4 1h1v1h-1zM5 1h1v1h-1zM6 1h1v1h-1zM7 1h1v1h-1zM8 1h1v1h-1zM9 1h1v1h-1zM1 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM8 2h1v1h-1zM9 2h1v1h-1zM10 2h1v1h-1zM1 3h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM8 3h1v1h-1zM9 3h1v1h-1zM10 3h1v1h-1zM8 4h1v1h-1zM9 4h1v1h-1zM10 4h1v1h-1zM6 5h1v1h-1zM7 5h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM7 6h1v1h-1zM5 7h1v1h-1zM6 7h1v1h-1zM7 7h1v1h-1zM5 9h1v1h-1zM6 9h1v1h-1zM7 9h1v1h-1zM5 10h1v1h-1zM6 10h1v1h-1zM7 10h1v1h-1z"}];
const TEAMS = ['Pink Pickles', 'Mint Goblins', 'Sky Noodles', 'Golden Goats'];
const KINDS = { pic: 'Picture', snd: 'Sound', vid: 'Video' };
const DEMO = { log: { '0-0-0': { Bean: { k: 'r', d: 100 } }, '0-3-1': { Zuzu: { k: 'w', d: -100 }, Bean: { k: 'r', d: 200 } } }, used: { '0-0-0': 1, '0-1-0': 1, '0-2-0': 1, '0-0-1': 1, '0-3-1': 1, '0-4-0': 1 }, scores: { Bean: 400, Zuzu: -50, Pip: 200, Mochi: 300 } };
const T2 = { set: { quiz: { mode: 'teams', teams: 2 } }, teamOf: { Bean: 0, Zuzu: 1, Pip: 0 } };
const END = { ...DEMO, pb: 1, used: Object.fromEntries([0, 1, 2].flatMap(c => [0, 1, 2].map(r => ['1-' + c + '-' + r, 1]))), log: {}, turn: 'Zuzu' };
const PH = { set: { quiz: { screen: true } } };
const CLUE = { quiz: SAVED[2], ...T2, turn: 't1', scores: { t0: 600, t1: 350 }, want: { c: 0, r: 0 }, q: { c: 0, r: 0 }, asked: true, left: 21 };
const SHARE = { ...CLUE, want: { c: 1, r: 0 }, q: { c: 1, r: 0 } };
// The tabs in the settings. Every setting above says which tab it belongs to.
const SETTABS = [{"k":"quiz","label":"Quiz","w":11,"h":11,"d":"M0 0h1v1h-1zM1 0h1v1h-1zM2 0h1v1h-1zM0 1h1v1h-1zM1 1h1v1h-1zM2 1h1v1h-1zM4 1h1v1h-1zM5 1h1v1h-1zM6 1h1v1h-1zM7 1h1v1h-1zM8 1h1v1h-1zM9 1h1v1h-1zM10 1h1v1h-1zM0 2h1v1h-1zM1 2h1v1h-1zM2 2h1v1h-1zM0 4h1v1h-1zM1 4h1v1h-1zM2 4h1v1h-1zM0 5h1v1h-1zM1 5h1v1h-1zM2 5h1v1h-1zM4 5h1v1h-1zM5 5h1v1h-1zM6 5h1v1h-1zM7 5h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM10 5h1v1h-1zM0 6h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM0 8h1v1h-1zM1 8h1v1h-1zM2 8h1v1h-1zM0 9h1v1h-1zM1 9h1v1h-1zM2 9h1v1h-1zM4 9h1v1h-1zM5 9h1v1h-1zM6 9h1v1h-1zM7 9h1v1h-1zM8 9h1v1h-1zM9 9h1v1h-1zM10 9h1v1h-1zM0 10h1v1h-1zM1 10h1v1h-1zM2 10h1v1h-1z"},{"k":"players","label":"Players","w":12,"h":8,"d":"M2 0h1v1h-1zM3 0h1v1h-1zM4 0h1v1h-1zM9 0h1v1h-1zM10 0h1v1h-1zM1 1h1v1h-1zM2 1h1v1h-1zM3 1h1v1h-1zM4 1h1v1h-1zM5 1h1v1h-1zM8 1h1v1h-1zM9 1h1v1h-1zM10 1h1v1h-1zM11 1h1v1h-1zM1 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM5 2h1v1h-1zM8 2h1v1h-1zM9 2h1v1h-1zM10 2h1v1h-1zM11 2h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM9 3h1v1h-1zM10 3h1v1h-1zM1 5h1v1h-1zM2 5h1v1h-1zM3 5h1v1h-1zM4 5h1v1h-1zM5 5h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM10 5h1v1h-1zM11 5h1v1h-1zM0 6h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM3 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM8 6h1v1h-1zM9 6h1v1h-1zM10 6h1v1h-1zM11 6h1v1h-1zM0 7h1v1h-1zM1 7h1v1h-1zM2 7h1v1h-1zM3 7h1v1h-1zM4 7h1v1h-1zM5 7h1v1h-1zM6 7h1v1h-1zM8 7h1v1h-1zM9 7h1v1h-1zM10 7h1v1h-1zM11 7h1v1h-1z"},{"k":"answers","label":"Answers","w":8,"h":8,"d":"M3 0h1v1h-1zM4 0h1v1h-1zM2 1h1v1h-1zM3 1h1v1h-1zM4 1h1v1h-1zM5 1h1v1h-1zM1 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM5 2h1v1h-1zM6 2h1v1h-1zM1 3h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM5 3h1v1h-1zM6 3h1v1h-1zM0 4h1v1h-1zM1 4h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM5 4h1v1h-1zM6 4h1v1h-1zM7 4h1v1h-1zM0 5h1v1h-1zM1 5h1v1h-1zM2 5h1v1h-1zM3 5h1v1h-1zM4 5h1v1h-1zM5 5h1v1h-1zM6 5h1v1h-1zM7 5h1v1h-1zM3 7h1v1h-1zM4 7h1v1h-1z"},{"k":"points","label":"Points","w":11,"h":9,"d":"M0 0h1v1h-1zM1 0h1v1h-1zM2 0h1v1h-1zM3 0h1v1h-1zM4 0h1v1h-1zM5 0h1v1h-1zM6 0h1v1h-1zM7 0h1v1h-1zM8 0h1v1h-1zM9 0h1v1h-1zM10 0h1v1h-1zM0 1h1v1h-1zM2 1h1v1h-1zM3 1h1v1h-1zM4 1h1v1h-1zM5 1h1v1h-1zM6 1h1v1h-1zM7 1h1v1h-1zM8 1h1v1h-1zM10 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM5 2h1v1h-1zM6 2h1v1h-1zM7 2h1v1h-1zM8 2h1v1h-1zM10 2h1v1h-1zM0 3h1v1h-1zM1 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM5 3h1v1h-1zM6 3h1v1h-1zM7 3h1v1h-1zM9 3h1v1h-1zM10 3h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM5 4h1v1h-1zM6 4h1v1h-1zM7 4h1v1h-1zM4 5h1v1h-1zM5 5h1v1h-1zM6 5h1v1h-1zM5 6h1v1h-1zM4 7h1v1h-1zM5 7h1v1h-1zM6 7h1v1h-1zM3 8h1v1h-1zM4 8h1v1h-1zM5 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1z"},{"k":"extras","label":"Extras","w":11,"h":11,"d":"M4 0h1v1h-1zM5 0h1v1h-1zM6 0h1v1h-1zM1 1h1v1h-1zM3 1h1v1h-1zM4 1h1v1h-1zM5 1h1v1h-1zM6 1h1v1h-1zM7 1h1v1h-1zM9 1h1v1h-1zM1 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM5 2h1v1h-1zM6 2h1v1h-1zM7 2h1v1h-1zM8 2h1v1h-1zM9 2h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM6 3h1v1h-1zM7 3h1v1h-1zM8 3h1v1h-1zM1 4h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM7 4h1v1h-1zM8 4h1v1h-1zM9 4h1v1h-1zM0 5h1v1h-1zM1 5h1v1h-1zM2 5h1v1h-1zM3 5h1v1h-1zM7 5h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM10 5h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM3 6h1v1h-1zM7 6h1v1h-1zM8 6h1v1h-1zM9 6h1v1h-1zM2 7h1v1h-1zM3 7h1v1h-1zM4 7h1v1h-1zM6 7h1v1h-1zM7 7h1v1h-1zM8 7h1v1h-1zM1 8h1v1h-1zM2 8h1v1h-1zM3 8h1v1h-1zM4 8h1v1h-1zM5 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM9 8h1v1h-1zM1 9h1v1h-1zM3 9h1v1h-1zM4 9h1v1h-1zM5 9h1v1h-1zM6 9h1v1h-1zM7 9h1v1h-1zM9 9h1v1h-1zM4 10h1v1h-1zM5 10h1v1h-1zM6 10h1v1h-1z"}];
const WM = { ...CLUE, want: { c: 2, r: 0 }, q: { c: 2, r: 0 }, duo: { t0: ['Bean', 'Pip'], t1: ['Zuzu', 'Mia'] }, words: {} };
const SCENES = {
  setplayers: { setTab: 'players' },
  setanswers: { setTab: 'answers' },
  setpoints: { setTab: 'points' },
  setextras: { setTab: 'extras' },

  tvlobby: PH,
  tvfirst: { ...DEMO, turn: 'Zuzu', want: { c: 0, r: 2 }, q: { c: 0, r: 2 }, asked: true, left: 24, buzz: [{ id: 'Bean', who: 'Bean', n: 0 }] },
  phlook: { ...DEMO, ...PH, turn: 'Zuzu' },
  phturn: { ...DEMO, ...PH, turn: 'Pip' },
  phbuzz: { ...DEMO, ...PH, turn: 'Zuzu', want: { c: 0, r: 2 }, q: { c: 0, r: 2 }, asked: true, left: 24 },
  phtype: { ...DEMO, ...PH, turn: 'Zuzu', want: { c: 0, r: 3 }, q: { c: 0, r: 3 }, asked: true, left: 14, answers: { Bean: 'A cube' } },
  phmc: { ...DEMO, ...PH, turn: 'Zuzu', want: { c: 2, r: 2 }, q: { c: 2, r: 2 }, asked: true, left: 8, answers: { Bean: 'B', Pip: 'B' } },
  bethost: { ...END, fin: 'bet', bets: { Bean: 400, Zuzu: 500 } },
  betme: { ...END, fin: 'bet', bets: { Bean: 400 }, bet: 300 },
  betans: { ...END, fin: 'q', q: { fin: true }, asked: true, left: 12, bets: { Bean: 400, Zuzu: 500, Pip: 300 }, answers: { Bean: '206', Zuzu: 'Zero', Pip: 'None at all' }, scores: { Bean: 400, Zuzu: 450, Pip: 200 }, marks: { Zuzu: { k: 'r', d: 500, side: 'Zuzu' } } },
  betres: { ...END, fin: 'q', q: { fin: true }, asked: true, shown: true, bets: { Bean: 400, Zuzu: 500, Pip: 300 }, answers: { Bean: '206', Zuzu: 'Zero', Pip: 'None at all' }, scores: { Bean: 0, Zuzu: 450, Pip: 500 }, marks: { Bean: { k: 'w', d: -400, side: 'Bean' }, Zuzu: { k: 'r', d: 500, side: 'Zuzu' }, Pip: { k: 'r', d: 300, side: 'Pip' } } },
  pick: { ...DEMO, turn: 'Zuzu', want: { c: 1, r: 2 } },
  secret: { ...DEMO, turn: 'Zuzu', want: { c: 1, r: 2 }, q: { c: 1, r: 2 } },
  buzz: { ...DEMO, turn: 'Zuzu', want: { c: 1, r: 2 }, q: { c: 1, r: 2 }, asked: true, scores: { Bean: 250, Zuzu: -50, Pip: 200 }, left: 17, buzz: [{ id: 'Bean', who: 'Bean', n: 0 }, { id: 'Pip', who: 'Pip', n: 1 }], marks: { b0: { k: 'w', d: -150, side: 'Bean' } } },
  first: { ...DEMO, turn: 'Zuzu', want: { c: 1, r: 2 }, q: { c: 1, r: 2 }, asked: true, left: 24, buzz: [{ id: 'Bean', who: 'Bean', n: 0 }] },
  all: { ...DEMO, turn: 'Zuzu', want: { c: 0, r: 3 }, q: { c: 0, r: 3 }, asked: true, scores: { Bean: 800, Zuzu: -50, Pip: 200 }, answers: { Bean: 'A cube', Zuzu: 'Triangle??' }, left: 12, marks: { Bean: { k: 'r', d: 400, side: 'Bean' } } },
  mine: { ...DEMO, turn: 'Pip' },
  mc: { ...DEMO, turn: 'Zuzu', want: { c: 2, r: 2 }, q: { c: 2, r: 2 }, asked: true, left: 19, answers: { Bean: 'B', Zuzu: 'A' } },
  mcme: { ...DEMO, turn: 'Zuzu', want: { c: 2, r: 2 }, q: { c: 2, r: 2 }, asked: true, left: 8, answers: { Bean: 'B', Pip: 'B' } },
  mcdone: { ...DEMO, turn: 'Zuzu', want: { c: 2, r: 2 }, q: { c: 2, r: 2 }, asked: true, shown: true, answers: { Bean: 'B', Zuzu: 'A', Pip: 'B' }, scores: { Bean: 700, Zuzu: -200, Pip: 500 }, marks: { Bean: { k: 'r', d: 300, side: 'Bean' }, Zuzu: { k: 'w', d: -150, side: 'Zuzu' }, Pip: { k: 'r', d: 300, side: 'Pip' } } },
  hints: { ...DEMO, turn: 'Zuzu', want: { c: 3, r: 4 }, q: { c: 3, r: 4 }, asked: true, left: 27, tips: 1 },
  hintsme: { ...DEMO, turn: 'Zuzu', want: { c: 3, r: 4 }, q: { c: 3, r: 4 }, asked: true, left: 11, tips: 2 },
  out: { ...DEMO, turn: 'Zuzu', want: { c: 1, r: 2 }, q: { c: 1, r: 2 }, asked: true, left: 9, scores: { Bean: 250, Zuzu: -200, Pip: 50 }, buzz: [{ id: 'Bean', who: 'Bean', n: 0 }, { id: 'Pip', who: 'Pip', n: 1 }, { id: 'Zuzu', who: 'Zuzu', n: 2 }], marks: { b0: { k: 'w', d: -150, side: 'Bean' }, b1: { k: 'w', d: -150, side: 'Pip' }, b2: { k: 'w', d: -150, side: 'Zuzu' } } },
  picker: { ...DEMO, set: { quiz: { answer: 'picker' } }, turn: 'Zuzu', want: { c: 1, r: 2 }, q: { c: 1, r: 2 }, asked: true, left: 22, buzz: [{ id: 'Zuzu', who: 'Zuzu', n: 0, auto: true }] },
  late: { ...DEMO, turn: 'Zuzu', want: { c: 1, r: 2 }, q: { c: 1, r: 2 }, asked: true, left: 0 },
  col: { ...DEMO, turn: 'Zuzu', want: { c: 1, r: 4 }, q: { c: 1, r: 4 }, asked: true, left: 16, answers: { Bean: '#F7C948' }, hsl: { h: 48, s: 88, l: 58 } },
  colhost: { ...DEMO, turn: 'Zuzu', want: { c: 1, r: 4 }, q: { c: 1, r: 4 }, asked: true, left: 16, answers: { Bean: '#F7C948', Zuzu: '#C6E04A' } },
  coldone: { ...DEMO, turn: 'Zuzu', want: { c: 1, r: 4 }, q: { c: 1, r: 4 }, asked: true, shown: true, answers: { Bean: '#F7C948', Zuzu: '#C6E04A', Pip: '#F2DC36' }, scores: { Bean: 400, Zuzu: -50, Pip: 700 }, marks: { Pip: { k: 'r', d: 500, side: 'Pip' } } },
  listen: { ...DEMO, turn: 'Zuzu', want: { c: 1, r: 2 }, q: { c: 1, r: 2 } },
  fix: { ...DEMO, turn: 'Zuzu', fixing: true },
  back: { ...DEMO, turn: 'Zuzu', back: '0-3-1', log: { '0-3-1': { Zuzu: { k: 'w', d: -100 }, Bean: { k: 'r', d: 200 } } } },
  kick: { kick: 'Zuzu' },
  move: { ...T2, moving: true },
  moveplay: { ...DEMO, ...T2, scores: { t0: 600, t1: 350 }, turn: 't1', moving: true },
  hasteam: { ...T2, sheet: false },
  swap: { ...T2, moving: true },
  open: { ...DEMO, turn: 'Zuzu', want: { c: 0, r: 0 }, q: { c: 0, r: 0 }, used: {}, asked: true, left: 21 },
  type: { ...DEMO, turn: 'Zuzu', want: { c: 0, r: 3 }, q: { c: 0, r: 3 }, asked: true, left: 14, answers: { Bean: 'A cube' } },
  teams: { ...DEMO, ...T2, scores: { t0: 600, t1: 350 }, turn: 't1' },
  teamlobby: T2,
  noteam: { set: T2.set, teamOf: { Bean: 0, Zuzu: 1 } },
  dbl: { ...DEMO, turn: 'Zuzu', bonus: { '0-0-2': 'x2' }, want: { c: 0, r: 2 }, q: { c: 0, r: 2 }, asked: true, left: 24 },
  steal: { ...DEMO, turn: 'Zuzu', bonus: { '0-0-2': 'steal' }, want: { c: 0, r: 2 }, q: { c: 0, r: 2 }, asked: true, shown: true, left: 20, buzz: [{ id: 'Pip', who: 'Pip', n: 0 }], marks: { b0: { k: 'r', d: 300, side: 'Pip' } }, scores: { Bean: 400, Zuzu: -50, Pip: 500 } },
  cluew: { ...CLUE, writers: { t0: 'Pip', t1: 'Zuzu' }, clues: { t1: 'Boom mountain' } },
  cluem: { ...CLUE, writers: { t0: 'Bean', t1: 'Zuzu' }, clues: { t0: 'Spiky yellow fruit', t1: 'Pizza enemy' }, given: { t0: true } },
  clueh: { ...CLUE, writers: { t0: 'Bean', t1: 'Zuzu' }, clues: { t0: 'Spiky yellow fruit', t1: 'Pizza enemy' }, given: { t0: true }, answers: { t0: 'Pineapple' } },
  sound: { sndOpen: true },
  exq: { ...DEMO, turn: 'Zuzu', want: null, q: { c: 0, ex: true }, asked: true, left: 24 },
  exwrite: { cell: { c: 0, ex: true } },
  wmwrite: { set: { quiz: { mode: 'teams' } }, quiz: SAVED[2], cell: { c: 2, r: 0 } },
  wmp: WM, wmin: { ...WM, words: { Pip: 'Cocoa' } },
  wmh: { ...WM, words: { Pip: 'Cocoa', Bean: 'cocoa' }, answers: { t0: 'Bean: cocoa, Pip: Cocoa' } },
  wmr: { ...WM, shown: true, words: { Pip: 'Cocoa', Bean: 'cocoa', Zuzu: 'Tea', Mia: 'Coffee' }, answers: { t0: 'Bean: cocoa, Pip: Cocoa', t1: 'Zuzu: Tea, Mia: Coffee' }, scores: { t0: 700, t1: 300 }, marks: { t0: { k: 'r', d: 100, side: 't0' }, t1: { k: 'w', d: -50, side: 't1' } } },
  share: { ...SHARE, shared: { t0: 'Cocoa be' }, by: { t0: 'Bean' } },
  sharelock: { ...SHARE, shared: { t0: 'Cocoa bean' }, answers: { t0: 'Cocoa bean' } },
  sharehost: { ...SHARE, answers: { t0: 'Cocoa bean', t1: 'Chocolate trees?' } },
  maketeam: { set: { quiz: { mode: 'teams' } }, quiz: SAVED[2], cell: { c: 1, r: 0 } },
  winme: { ...END, done: true, scores: { Bean: 0, Zuzu: 450, Pip: 500 }, finD: { Bean: { d: -400 }, Zuzu: { d: 500 }, Pip: { d: 300 } }, log: { a: { Bean: { r: 3, w: 1, b: 5 }, Zuzu: { r: 2, w: 6, b: 2 }, Pip: { r: 4, w: 2, b: 3, c: 2, st: 300 } } } },
  fileout: { screen: 'edit', file: { out: true, name: 'Useless Knowledge.json', text: '{\n "app": "Fun Bit",\n "version": 1,\n "quizzes": [\n  {\n   "name": "Useless Knowledge",', note: 'Saved! Keep this file somewhere safe.' } },
  notelig: { quiz: SAVED[2] },
  makeelig: { quiz: SAVED[2] },
  makeclue: { set: { quiz: { mode: 'teams' } }, quiz: SAVED[2], cell: { c: 0, r: 0 } },
  done: { ...END, log: { a: { Bean: { r: 3, w: 1, b: 5, c: 0, st: 0 }, Zuzu: { r: 2, w: 6, b: 2 }, Pip: { r: 4, w: 2, b: 3, c: 2, st: 300 } } }, done: true, scores: { Bean: 0, Zuzu: 450, Pip: 500 }, finD: { Bean: { d: -400 }, Zuzu: { d: 500 }, Pip: { d: 300 } } }
};

const NAMES = {
  0: { blob: 'Blob', cat: 'Cat', ghost: 'Ghost', toast: 'Toast', drop: 'Drop', bear: 'Bear' },
  3: { none: 'No hat', party: 'Party hat', beanie: 'Beanie', prop: 'Propeller', sprout: 'Sprout', pot: 'Pot', bow: 'Bow', top: 'Top hat', cowboy: 'Cowboy', wizard: 'Wizard', pirate: 'Pirate', chef: 'Chef', viking: 'Viking', phones: 'Headset', halo: 'Halo', cone: 'Cone', duck: 'Duck' }
};
const any = o => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; };

class Component extends DCLogic {
  state = {};
  timers = [];
  kept = (() => { try { const k = JSON.parse(localStorage.getItem('funbit-sound')) || {}; return { mute: !!k.mute, vol: k.vol >= 0 && k.vol <= 100 ? +k.vol : undefined, snd: k.snd || {} }; } catch (e) { return {}; } })();
  now() {
    const p = this.props, role = p.role || 'host', screen = p.start || 'name';
    return {
      screen, role, invite: !!p.invite, name: p.player || '', look: CAST[p.player] || CAST.Pip,
      joinOpen: !!p.join || !!p.code, code: p.code || '', err: p.code ? ERRORS[1] : '', tries: 1,
      pick: p.pick || (role === 'guest' ? 'quiz' : ''), sheet: !!p.sheet,
      as: p.player || (role === 'host' ? 'Mochi' : 'Pip'), folks: ['Mochi', 'Bean', 'Zuzu', 'Pip'].slice(0, p.alone ? 1 : 4).map((n, i) => ({ name: n, look: CAST[n], host: !i, ready: i < 2 })), sndOpen: false, mute: !!this.kept.mute, vol: this.kept.vol === undefined ? 50 : this.kept.vol, snd: { buzz: true, game: true, react: true, ...this.kept.snd }, fx: [], bonus: {}, file: null,
      copied: false, starting: false, tick: 3, dlg: p.dlg || '', set: p.gh ? { quiz: { host: p.gh } } : {}, quiz: SAVED[0], saved: SAVED, dirty: !!p.dirty, tab: 0, teamOf: {}, moving: false, tv: p.tv || '', kick: '', kicked: !!p.kicked, log: {}, back: '', fixing: false, fixText: {}, turn: '', spin: false, want: null, ...this.noQ, sure: '',
      cell: p.cell === 'final' ? { fin: true } : p.cell ? { c: +p.cell[0], r: +p.cell[2] } : null, pb: 0, used: {}, scores: {}, done: false, ...(p.demo ? SCENES[p.demo] : {}), ...this.state
    };
  }
  after(ms, fn) { this.timers.push(setTimeout(fn, ms)); }
  clear() { this.timers.forEach(clearTimeout); this.timers = []; }
  // Space is the buzzer, unless someone is typing.
  componentDidMount() {
    this.onKey = e => { const t = e.target; if (e.code !== 'Space' || !this.space || (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'range')))) return; e.preventDefault(); if (!e.repeat) this.space(); };
    window.addEventListener('keydown', this.onKey);
    this.onPlayM = e => this.tune(e.target); window.addEventListener('play', this.onPlayM, true);
  }
  componentWillUnmount() { this.clear(); clearTimeout(this.clockT); window.removeEventListener('keydown', this.onKey); window.removeEventListener('play', this.onPlayM, true); clearTimeout(this.fxT); }
  enter(role) {
    this.clear();
    const s = this.now(), name = s.name.trim() || 'Pip', me = { name, look: s.look, host: role === 'host', ready: role === 'host' }, boss = s.invite ? 'Mochi' : 'Host';
    this.setState({ moving: false, kick: '', kicked: false, screen: 'lobby', role, sheet: false, joinOpen: false, code: '', err: '', invite: false, tv: '', teamOf: {}, dlg: '', pick: role === 'guest' || GAMES.length === 1 ? GAMES[0].id : '', as: name,
      folks: role === 'host' ? [me] : [{ name: boss === name ? boss + ' 1' : boss, look: CAST.Mochi, host: true, ready: true }, me] });
  }
  // For trying things out without a server: add players by hand and see the game through their eyes.
  addTest() {
    const s = this.now(); let n = 2; while (s.folks.some(p => p.name === 'Player ' + n)) n++;
    if (s.folks.length < MAX) this.setState({ folks: s.folks.concat({ name: 'Player ' + n, look: [any(ART.bodies), any(ART.colors), any(ART.faces), any(ART.hats)], host: false, ready: true, test: true }) });
  }
  viewAs(o) { this.setState({ draft: '', bet: null, hsl: null, moving: false, fixing: false, sheet: false, dlg: '', ...o }); }
  copy() {
    const fallback = () => { try { const t = document.createElement('textarea'); t.value = LINK; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); } catch (e) {} };
    try { navigator.clipboard.writeText(LINK).catch(fallback); } catch (e) { fallback(); }
    this.setState({ copied: true });
    clearTimeout(this.copyT);
    this.copyT = setTimeout(() => this.setState({ copied: false }), 1800);
  }
  count(n) { this.setState({ starting: true, tick: n, dlg: '' }); if (n === 0 && this.now().pick === 'quiz') return this.playQuiz(); if (n > 0) this.after(800, () => this.count(n - 1)); }

  edit(fn) { const q = copyOf(this.now().quiz); q.last = q.last || newLast(); fn(q, q.boards[this.now().tab]); q.boards.forEach(fit); this.setState({ quiz: q, dirty: true, sure: '' }); }
  opt(id, key) { const g = GAMES.find(x => x.id === id), d = g.settings.find(x => x.key === key), v = (this.now().set[id] || {})[key]; return v === undefined ? d.def : v; }
  put(id, key, v) { const all = this.now().set; this.setState({ set: { ...all, [id]: { ...all[id], [key]: v } } }); }
  playQuiz() {
    const s = this.now(), n = this.opt('quiz', 'teams'), teamOf = { ...s.teamOf }, size = i => this.ctx.crew.filter(p => teamOf[p.name] === i).length;
    this.ctx.crew.forEach(p => { if (this.teamIdx(p, s) === null) teamOf[p.name] = Array.from({ length: n }, (_, i) => i).sort((a, b) => size(a) - size(b))[0]; });
    this.go({ screen: 'play', starting: false, dlg: '', pb: 0, used: {}, log: {}, fixing: false, back: '', scores: {}, turn: '', want: null, done: false, fin: '', bets: {}, bet: null, finD: null, exSeen: {}, bonus: this.hideBonus(), teamOf, ...this.noQ });
  }
  // Bonus tiles are spread over every board when the game starts. Nobody knows where they are, not even the game host.
  hideBonus() {
    const out = {}, n = +this.opt('quiz', 'bonus');
    this.now().quiz.boards.forEach((b, i) => {
      const used = [], all = []; for (let c = 0; c < b.cols; c++) for (let r = 0; r < b.rows; r++) if (this.usable(b.cats[c].cells[r])) all.push([i + '-' + c + '-' + r, b.cats[c].cells[r]]);
      mixUp(all).slice(0, Math.min(n, Math.floor(all.length / 2))).forEach(([k, t]) => { const kinds = ['x2'].concat(typeOf(t) === 'buzz' ? ['steal'] : [], this.opt('quiz', 'minus') === 'none' ? [] : ['safe']); const n = x => used.filter(u => u === x).length, low = Math.min(...kinds.map(n)), pick = kinds.filter(x => n(x) === low); out[k] = pick[Math.floor(Math.random() * pick.length)]; used.push(out[k]); });
    });
    return out;
  }
  bonusAt(s) { return s.q && !s.q.fin && !s.q.ex ? (s.bonus || {})[s.pb + '-' + s.q.c + '-' + s.q.r] || '' : ''; }
  // Team questions need teams, so they are never part of a solo game.
  usable(t) { return !!t.q.trim() && (!needsTeams(t) || this.opt('quiz', 'mode') === 'teams'); }
  stealFrom(id) {
    const s = this.now(), win = Object.values(s.marks).find(m => m.k === 'r'); if (!win || s.stole) return;
    const p = this.cellAt(s).p, have = s.scores[id] || 0, d = this.opt('quiz', 'below') ? p : Math.min(p, Math.max(0, have));
    this.go({ stole: { by: win.side, from: id, d }, marks: { ...s.marks, st1: { k: 'w', d: -d, side: id, st: true }, st2: { k: 'r', d, side: win.side, st: true } }, scores: { ...s.scores, [id]: have - d, [win.side]: (s.scores[win.side] || 0) + d } });
  }
  noQ = { words: {}, duo: {}, noTime: false, shared: {}, by: {}, stole: null, clues: {}, given: {}, writers: {}, hsl: null, from: 0, left: null, tips: 0, q: null, asked: false, buzz: [], answers: {}, marks: {}, shown: false, draft: '' };
  // Every step of a round goes through go(): it plays the sound, saves the step and runs the clock.
  go(o) {
    const s = this.now(); this.clear();
    if (o.asked && !s.asked && !o.shown && s.q) { const t = this.limit(this.cellAt(s)); o = { ...o, left: t || null }; }
    this.cue(s, o); this.setState(o); this.tock(); }
  teamIdx(p, s) { const n = this.opt('quiz', 'teams'), t = s.teamOf[p.name]; return t !== undefined && t < n ? t : null; }
  cellAt(s) { return s.q.fin ? s.quiz.last : s.q.ex ? s.quiz.boards[s.pb].cats[s.q.c].ex : s.quiz.boards[s.pb].cats[s.q.c].cells[s.q.r]; }
  // 0 means no clock. The game host can also take the limit off while a question is open.
  limit(cell) { return this.now().noTime ? 0 : cell.time === undefined ? +this.opt('quiz', 'time') : cell.time; }
  // The clock only runs while players can see the question, and it waits while a buzzer answer is being given.
  tock() {
    clearTimeout(this.clockT);
    this.clockT = setTimeout(() => {
      const s = this.now(), cur = s.q && this.current(s); if (s.screen !== 'play' || !s.q || !s.asked || s.shown || s.left === null || s.left <= 0) return;
      if (cur && !cur.auto) return this.tock();
      if (s.left === 1 && this.cellAt(s).team) { // whatever the team has written when time runs out is their answer
        const answers = { ...s.answers }; Object.keys(s.shared).forEach(id => { if (!answers[id] && s.shared[id].trim()) answers[id] = s.shared[id].trim(); });
        return this.go({ left: 0, answers });
      }
      if (s.left === 1 && this.cellAt(s).match && s.draft.trim()) {
        const side = this.ctx.sides.find(x => x.members.some(m => m.me)), who = side && side.members.find(m => m.me).name;
        if (side && (s.duo[side.id] || []).includes(who) && !s.words[who]) this.sendWord(side.id, who, s.draft);
        return this.go({ left: 0 });
      }
      if (s.left === 1) { // a color that was picked but not sent still counts
        const cell = this.cellAt(s), me = this.ctx.sides.find(x => x.members.some(m => m.me)), late = cell.color && s.hsl && me && !this.ctx.amGH && !s.answers[me.id];
        return this.go({ left: 0, ...(late ? { answers: { ...s.answers, [me.id]: hexOf(s.hsl) } } : {}) });
      }
      if (s.left <= 6) this.play('tick'); this.setState({ left: s.left - 1 }); this.tock();
    }, 1000);
  }
  // When the setting says so, the player who picked the tile is up first, without buzzing.
  // An example question (w.ex) explains how a column works. It gives no points, changes no turn and can be shown as often as you like.
  openTile(w) {
    const s = this.now(), side = this.ctx.sides.find(x => x.id === s.turn), cell = this.cellAt({ ...s, q: w }), up = this.opt('quiz', 'answer') === 'picker' && side && typeOf(cell) === 'buzz';
    const writers = {}; if (cell.pair) this.ctx.sides.forEach(x => { writers[x.id] = x.members[Math.floor(Math.random() * x.members.length)].name; });
    const duo = {}; if (cell.match) this.ctx.sides.forEach(x => { duo[x.id] = x.members.length > 1 ? mixUp(x.members).slice(0, 2).map(m => m.name) : []; });
    this.go({ ...this.noQ, writers, duo, q: w, want: w.ex ? s.want : w, ...(w.ex ? { exSeen: { ...s.exSeen, [s.pb + '-' + w.c]: 1 } } : {}), buzz: up ? [{ id: side.id, who: side.name, n: 0, auto: true }] : [] });
  }
  reopen() {
    const s = this.now(), cell = this.cellAt(s), cur = this.current(s), buzz = cur ? s.buzz.slice(0, -1) : s.buzz;
    this.go({ buzz, from: buzz.length, left: s.asked && this.limit(cell) ? this.limit(cell) : null });
  }
  current(s) { const b = s.buzz[s.buzz.length - 1]; return b && !s.marks['b' + b.n] ? b : null; }
  canBuzz(s) {
    if (s.left === 0) return [];
    const picked = s.buzz[0] && s.buzz[0].auto && !s.from, since = s.buzz.slice(s.from);
    return picked ? [] : this.opt('quiz', 'spam') === 'free' ? this.ctx.sides : this.ctx.sides.filter(x => !since.some(b => b.id === x.id));
  }
  // What a question did to every side: points, right, wrong, first buzz, color wins and stolen points. The awards at the end are made from this.
  bySide(marks) {
    const out = {}, s = this.now(), at = id => out[id] = out[id] || { d: 0, r: 0, w: 0, b: 0, c: 0, st: 0 };
    Object.values(marks).forEach(m => { const x = at(m.side); x.d += m.d; if (m.st) { if (m.k === 'r') x.st += m.d; } else { x[m.k]++; if (m.col) x.c++; } });
    if (s.buzz[0] && !s.buzz[0].auto) at(s.buzz[0].id).b++;
    return out;
  }
  awards(s, sides) {
    const all = Object.values(s.log || {}).concat(s.finD ? [s.finD] : []), sum = (id, k) => all.reduce((n, l) => n + ((l[id] || {})[k] || 0), 0), had = {}, out = [];
    [['b', 'Fastest finger', n => plural(n, 'first buzz').replace('buzzs', 'buzzes')], ['w', 'Confidently wrong', n => plural(n, 'wrong answer')], ['c', 'Color genius', n => plural(n, 'color win')], ['st', 'Sticky fingers', n => 'stole ' + n], ['r', 'Big brain', n => plural(n, 'right answer')]].forEach(([k, title, say]) => {
      const best = sides.map(x => [x, sum(x.id, k)]).filter(e => e[1] > 0).sort((x, y) => (had[x[0].id] || 0) - (had[y[0].id] || 0)).sort((x, y) => y[1] - x[1])[0];
      if (best) { had[best[0].id] = (had[best[0].id] || 0) + 1; out.push({ side: best[0], title, note: say(best[1]) }); }
    });
    return out.slice(0, 4);
  }
  // Sounds are made on the spot, 8-bit style. Every player has their own buzzer.
  beep(notes, type, vol, kind) {
    const s = this.now(), loud = s.vol / 50; if (s.mute || !loud || !s.snd[kind || 'game']) return; vol = (vol || 0.06) * loud;
    try {
      const A = this.ac = this.ac || new (window.AudioContext || window.webkitAudioContext)(); if (A.state === 'suspended') A.resume();
      notes.forEach(([f, at, len]) => { const o = A.createOscillator(), g = A.createGain(), t = A.currentTime + at; g.gain.value = 0; o.type = type || 'square'; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.setValueAtTime(vol, t + len * 0.7); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g); g.connect(A.destination); o.start(t); o.stop(t + len); });
    } catch (e) {}
  }
  // Sounds and videos inside questions follow the same volume.
  tune(m) { const s = this.now(); if (m && m.pause) { m.volume = Math.min(1, s.vol / 100); m.muted = !!s.mute; } }
  setSound(o) {
    this.setState(o); const s = { ...this.now(), ...o };
    try { localStorage.setItem('funbit-sound', JSON.stringify({ mute: s.mute, vol: s.vol, snd: s.snd })); } catch (e) {}
    setTimeout(() => document.querySelectorAll('.party audio, .party video').forEach(m => this.tune(m)), 30);
  }
  // The "correct!" sound: a quick run of little bells with a crisp tick on every note and a long, bright ring at the end.
  bells(A, out, vol) {
    const t0 = A.currentTime + 0.01, tick = A.createBuffer(1, Math.floor(A.sampleRate * 0.012), A.sampleRate), d = tick.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    [[784, 0, 0.16, 0.7], [1047, 0.065, 0.18, 0.8], [1319, 0.13, 0.22, 0.9], [2093, 0.215, 0.75, 1], [1568, 0.215, 0.6, 0.45]].forEach(([f, at, len, loud]) => {
      const t = t0 + at;
      [[1, 1, 'triangle', 1], [2, 0.28, 'sine', 0.6], [3.01, 0.13, 'sine', 0.35], [5.4, 0.05, 'sine', 0.15]].forEach(([m, g, type, ring]) => { const o = A.createOscillator(), v = A.createGain(), l = len * ring; v.gain.value = 0; o.type = type; o.frequency.setValueAtTime(f * m, t); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol * loud * g, t + 0.003); v.gain.exponentialRampToValueAtTime(0.0001, t + l); o.connect(v); v.connect(out); o.start(t); o.stop(t + l + 0.02); });
      const n = A.createBufferSource(), h = A.createBiquadFilter(), v = A.createGain(); v.gain.value = 0; n.buffer = tick; h.type = 'highpass'; h.frequency.setValueAtTime(4000, t); v.gain.setValueAtTime(vol * 0.55 * loud, t); n.connect(h); h.connect(v); v.connect(out); n.start(t);
    });
  }
  correct() {
    const s = this.now(); if (s.mute || !s.vol || !s.snd.game) return;
    try { const A = this.ac = this.ac || new (window.AudioContext || window.webkitAudioContext)(); if (A.state === 'suspended') A.resume(); this.bells(A, A.destination, 0.16 * s.vol / 50); } catch (e) {}
  }
  play(k) { if (k === 'right') return this.correct(); const x = SOUNDS[k]; if (x) this.beep(x[0], x[1], x[2]); }
  cue(s, o) {
    const n = x => Object.keys(x || {}).length, more = k => o[k] && n(o[k]) > n(s[k]);
    if (o.buzz && o.buzz.length > s.buzz.length && !o.buzz[0].auto) { const who = o.buzz[o.buzz.length - 1].who, i = Math.max(0, s.folks.findIndex(p => p.name === who)); return this.beep(BUZZ[i % BUZZ.length].map((f, j) => [f, j * 0.09, 0.1]), i % 2 ? 'sawtooth' : 'square', 0.08, 'buzz'); }
    if (o.stole) return this.play('steal');
    if (more('marks') || (o.marks && n(o.marks) && !o.q && !o.fin && n(o.marks) === n(s.marks) && o.marks !== s.marks)) return this.play(Object.keys(o.marks).some(k => o.marks[k].k === 'r' && (!s.marks[k] || s.marks[k].k !== 'r')) ? 'right' : 'wrong');
    if (o.done) return this.play('win');
    if (o.shown && !s.shown) return this.play('show');
    if (o.q && !s.q) return this.play(this.bonusAt({ ...s, ...o }) ? 'bonus' : 'open');
    if ((o.asked && !s.asked) || o.fin === 'bet' || more('given')) return this.play('show');
    if (more('answers') || more('words') || more('bets') || more('clues') || o.want) return this.play('pick');
  }
  // Reactions use 12 fixed places. A new one takes the next place, so the ones already flying are left alone.
  react(k, who) {
    const now = Date.now(); if (now - (this.lastFx || 0) < 120) return; this.lastFx = now;
    const n = this.fxN = (this.fxN || 0) + 1, fx = Array.from({ length: 12 }, (_, i) => this.now().fx[i] || null); fx[n % 12] = { k, who, x: 6 + Math.random() * 80, odd: Math.floor(n / 12) % 2, sway: Math.round(Math.random() * 60 - 30), spin: Math.round(Math.random() * 24 - 12) };
    this.setState({ fx }); this.beep([[500 + k * 90, 0, 0.05], [760 + k * 90, 0.05, 0.07]], 'triangle', 0.08, 'react');
    clearTimeout(this.fxT); this.fxT = setTimeout(() => this.setState({ fx: [] }), 3200);
  }
  // key is a side for "everyone" questions, or one single buzz ("b0", "b1"...) for buzzer questions.
  mark(key, k) {
    const s = this.now(), marks = { ...s.marks }, scores = { ...s.scores }, old = marks[key], cell = this.cellAt(s), z = s.buzz.find(b => 'b' + b.n === key), side = z ? z.id : key;
    if (marks.st1) ['st1', 'st2'].forEach(x => { scores[marks[x].side] -= marks[x].d; delete marks[x]; });
    if (old) { scores[side] -= old.d; delete marks[key]; }
    if (!old || old.k !== k) { const have = scores[side] || 0, d = this.points(k, this.worth(s, side, cell), have, s.q.fin); marks[key] = { k, d, side }; scores[side] = have + d; }
    const won = !!z && marks[key] && k === 'r';
    this.go({ marks, scores, stole: null, ...(won ? { asked: true, shown: true } : {}) });
  }
  picker(c, put) {
    const at = e => { const q = e.currentTarget.getBoundingClientRect(), x = Math.max(0, Math.min(0.999, (e.clientX - q.left) / q.width)), y = Math.max(0, Math.min(1, (e.clientY - q.top) / q.height)); put({ ...c, h: Math.round(x * 360), l: Math.round(94 - y * 86), s: c.s < 8 ? 90 : c.s }); };
    const cells = []; for (let y = 0; y < 9; y++) for (let x = 0; x < 24; x++) cells.push({ x, y, f: 'hsl(' + (x * 15 + 7) + ',' + Math.max(c.s, 8) + '%,' + (92 - y * 10) + '%)' });
    const bar = list => ({ background: 'linear-gradient(90deg,' + list.join(',') + ')' }), row = (label, k, max, stops) => ({ label, v: c[k], min: 0, max, st: bar(stops), on: e => put({ ...c, [k]: +e.target.value }) }), hsl = (h, s, l) => 'hsl(' + h + ',' + s + '%,' + l + '%)';
    return { pkCells: cells, pkPin: { left: c.h / 360 * 100 + '%', top: Math.max(0, Math.min(100, (94 - c.l) / 86 * 100)) + '%', background: hexOf(c) }, pkSw: { '--face': hexOf(c) }, pkName: 'Your color, ' + hexOf(c),
      pkDown: e => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {} at(e); }, pkMove: e => { if (e.buttons) at(e); },
      pkRows: [row('Color', 'h', 359, [0, 60, 120, 180, 240, 300, 360].map(h => hsl(h, 90, 55))), row('Strength', 's', 100, [hsl(c.h, 0, c.l), hsl(c.h, 100, c.l)]), row('Light', 'l', 100, [hsl(c.h, c.s, 0), hsl(c.h, c.s, 50), hsl(c.h, c.s, 100)])] };
  }
  finalOn() { return this.opt('quiz', 'final') && hasLast(this.now().quiz); }
  // Even with 0 points you can bet as much as the most valuable tile, so nobody is out of the race.
  maxBet(id) { const s = this.now(); return Math.max(s.scores[id] || 0, ...s.quiz.boards.flatMap(b => b.cats.slice(0, b.cols).flatMap(c => c.cells.slice(0, b.rows).filter(t => this.usable(t)).map(t => t.p)))); }
  worth(s, id, cell) { return s.q.ex ? 0 : s.q.fin ? (s.bets || {})[id] || 0 : cell.p * (this.bonusAt(s) === 'x2' ? 2 : 1); }
  // Word match: the team's answer is in as soon as both players have written their word.
  sendWord(id, who, text) {
    const s = this.now(), words = { ...s.words, [who]: text.trim() }, pair = s.duo[id] || [], full = pair.length === 2 && pair.every(n => words[n]);
    this.go({ words, draft: '', ...(full ? { answers: { ...s.answers, [id]: pair.map(n => n + ': ' + words[n]).join(', ') } } : {}) });
  }
  lockBets() { this.go({ ...this.noQ, fin: 'q', q: { fin: true } }); }
  points(k, p, have, bet) {
    const rule = bet ? 'full' : this.opt('quiz', 'minus'), d = k === 'r' ? p : rule === 'none' ? 0 : this.bonusAt(this.now()) === 'safe' ? 0 : -(rule === 'half' ? p / 2 : p);
    return d < 0 && !this.opt('quiz', 'below') ? Math.max(d, -Math.max(0, have)) : d;
  }
  // Multiple choice knows the right answer, so showing it also hands out the points.
  reveal() {
    const s = this.now(), cell = this.cellAt(s), marks = { ...s.marks }, scores = { ...s.scores };
    if (s.q.fin) { // in the final, everyone either wins or loses their bet
      const best = cell.color ? Math.min(...this.ctx.sides.filter(x => s.answers[x.id]).map(x => gap(s.answers[x.id], cell.hex))) : 0;
      this.ctx.sides.forEach(({ id }) => { const a = s.answers[id]; if (marks[id] || (a && !cell.color && !cell.mc)) return;
        const k = a && (cell.color ? gap(a, cell.hex) - best < 0.0005 : a === LET[cell.ok]) ? 'r' : 'w', have = scores[id] || 0, d = this.points(k, this.worth(s, id, cell), have, true); marks[id] = { k, d, side: id }; scores[id] = have + d; });
      return this.go({ marks, scores, asked: true, shown: true });
    }
    if (cell.match) this.ctx.sides.forEach(({ id }) => { if (!s.answers[id] || marks[id]) return; const [x, y] = s.duo[id].map(n => wordOf(s.words[n])), k = x && x === y ? 'r' : 'w', have = scores[id] || 0, d = this.points(k, this.worth(s, id, cell), have); marks[id] = { k, d, side: id }; scores[id] = have + d; });
    if (cell.color) {
      const in1 = this.ctx.sides.filter(x => s.answers[x.id]), best = Math.min(...in1.map(x => gap(s.answers[x.id], cell.hex)));
      in1.forEach(({ id }) => { if (!marks[id] && gap(s.answers[id], cell.hex) - best < 0.0005) { const d = this.worth(s, id, cell); marks[id] = { k: 'r', d, side: id, col: true }; scores[id] = (scores[id] || 0) + d; } });
    }
    if (cell.mc) this.ctx.sides.forEach(({ id }) => { if (!s.answers[id] || marks[id]) return; const k = s.answers[id] === LET[cell.ok] ? 'r' : 'w', have = scores[id] || 0, d = this.points(k, this.worth(s, id, cell), have); marks[id] = { k, d, side: id }; scores[id] = have + d; });
    this.go({ marks, scores, asked: true, shown: true });
  }
  spin() {
    const ids = this.ctx.sides.map(x => x.id), win = ids[Math.floor(Math.random() * ids.length)], end = { turn: win, spin: false, want: null };
    if (ids.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return this.go(end);
    this.clear();
    const hops = ids.length * 4, first = ids.indexOf(win) + 1;
    const hop = i => { if (i >= hops) return this.go(end); this.play('tick'); this.setState({ spin: true, want: null, turn: ids[(first + i) % ids.length] }); this.after(70 + i * 14, () => hop(i + 1)); };
    hop(0);
  }
  free(s) { const b = s.quiz.boards[s.pb], out = []; for (let c = 0; c < b.cols; c++) for (let r = 0; r < b.rows; r++) if (this.usable(b.cats[c].cells[r]) && !s.used[s.pb + '-' + c + '-' + r]) out.push({ c, r }); return out; }
  buzz(id, who) { const s = this.now(); if (!s.q || s.shown || typeOf(this.cellAt(s)) !== 'buzz' || this.current(s) || !this.canBuzz(s).some(x => x.id === id)) return; this.go({ buzz: s.buzz.concat({ id, who, n: s.buzz.length ? s.buzz[s.buzz.length - 1].n + 1 : 0 }) }); }
  // The pick goes around: whoever is next in line after the last picker, then back to the first.
  after1(id) { const a = this.ctx.sides, i = a.findIndex(x => x.id === id); return i < 0 ? id : a[(i + 1) % a.length].id; }
  finishTile() { const s = this.now(); if (s.q.fin) return this.go({ done: true, fin: '', finD: this.bySide(s.marks), ...this.noQ }); if (s.q.ex) return this.go({ ...this.noQ }); this.go({ turn: this.after1(s.turn), log: { ...s.log, [s.pb + '-' + s.q.c + '-' + s.q.r]: this.bySide(s.marks) }, used: { ...s.used, [s.pb + '-' + s.q.c + '-' + s.q.r]: 1 }, want: null, ...this.noQ }); }
  next() { const s = this.now(); this.go(s.pb + 1 < s.quiz.boards.length ? { pb: s.pb + 1, want: null, ...this.noQ } : this.finalOn() ? { fin: 'bet', bets: {}, bet: null, want: null, ...this.noQ } : { done: true, ...this.noQ }); }
  // Files: one plain text file holds everything, pictures and sounds included.
  async packed(q) {
    const c = copyOf(q), cells = c.boards.flatMap(b => b.cats.flatMap(x => x.cells.concat(x.ex ? [x.ex] : []))).concat(c.last ? [c.last] : []);
    for (const t of cells) if (t.m && !/^data:/.test(t.m.u)) try { const f = await (await fetch(t.m.u)).blob(); t.m.u = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); }); } catch (e) {}
    return c;
  }
  async toFile(list, name, all) {
    const data = { app: 'Fun Bit', version: 1, quizzes: await Promise.all(list.map(q => this.packed(q))) }; if (all) data.settings = this.now().set.quiz || {};
    const text = JSON.stringify(data, null, 1), file = (name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Fun Bit quiz') + '.json';
    this.setState({ file: { out: true, name: file, text, note: 'Getting your file ready...' } });
    let ok = false;
    try { let host = null; try { host = window.claude || window.parent.claude; } catch (e) {} const dl = host && host.use ? await host.use('downloads') : null; if (dl) { await dl.save({ filename: file, data: text }); ok = true; } } catch (e) { return this.setState({ file: { out: true, name: file, text, note: 'The file was not saved. You can copy the text instead.' } }); }
    if (!ok) try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = file; document.body.append(a); a.click(); a.remove(); } catch (e) {}
    this.setState({ file: { out: true, name: file, text, note: ok ? 'Saved! Keep this file somewhere safe.' : 'If no download starts, copy the text below and keep it in a text file.' } });
  }
  // Only takes over what a quiz can hold, so a broken or strange file can't mess up the game.
  fromFile(text) {
    const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', int = (v, a, b, d) => Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : d;
    const tile = (t, r) => { t = t && typeof t === 'object' ? t : {}; const o = { q: str(t.q, 160), a: str(t.a, 60), p: int(t.p, 0, 5000, (r + 1) * 100) };
      if (t.match) o.match = true; else if (t.team) o.team = true; else if (t.pair) { o.pair = true; o.w = str(t.w, 120); } else if (t.color && /^#[0-9A-F]{6}$/i.test(t.hex)) { o.color = true; o.hex = t.hex.toUpperCase(); o.hsl = hslOf(o.hex); } else if (t.mc && Array.isArray(t.opts)) { o.mc = true; o.opts = t.opts.slice(0, 6).map(x => str(x, 40)); while (o.opts.length < 2) o.opts.push(''); o.ok = int(t.ok, 0, o.opts.length - 1, 0); } else if (t.all) o.all = true;
      if (Array.isArray(t.hints)) o.hints = t.hints.slice(0, 5).map(x => str(x, 90)); if (t.time !== undefined) o.time = int(t.time, 0, 600, 30);
      if (t.m && KINDS[t.m.k] && /^(data:(image|audio|video)\/|\/_blob\/)/.test(t.m.u)) o.m = { k: t.m.k, u: t.m.u, n: str(t.m.n, 80) }; return o; };
    try {
      const d = JSON.parse(text), list = (Array.isArray(d.quizzes) ? d.quizzes : [d.quiz || d]).filter(x => x && Array.isArray(x.boards) && x.boards.length);
      if (!list.length) throw 0;
      const got = list.slice(0, 50).map((x, i) => { const out = { id: 'f' + Date.now() + i, name: str(x.name, 24), boards: x.boards.slice(0, LIM.boards).map(b => { const cols = int(b.cols, 1, 8, 5), rows = int(b.rows, 1, 8, 5); return fit({ cols, rows, cats: (Array.isArray(b.cats) ? b.cats : []).slice(0, 8).map(c => ({ ...(c && c.ex && typeof c.ex === 'object' ? { ex: { ...tile(c.ex, 0), p: 0 } } : {}), name: str(c && c.name, 18), cells: (c && Array.isArray(c.cells) ? c.cells : []).slice(0, 8).map(tile) })) }); }) };
        if (x.last && typeof x.last === 'object') { const l = tile(x.last, 0); if (!l.mc && !l.color) l.all = true; delete l.pair; delete l.team; delete l.match; out.last = { ...l, p: 0, topic: str(x.last.topic, 24) }; } return out; });
      const s = this.now(), g = GAMES.find(x => x.id === 'quiz'), set = {}; if (d.settings) g.settings.forEach(k => { const v = d.settings[k.key]; if (k.type === 'toggle' ? typeof v === 'boolean' : k.type === 'number' ? v >= k.min && v <= k.max : k.type === 'choice' && k.options.some(o => o[0] === v)) set[k.key] = v; });
      this.setState({ quiz: copyOf(got[0]), saved: s.saved.concat(got), tab: 0, dirty: false, sure: '', cell: null, set: { ...s.set, quiz: { ...s.set.quiz, ...set } }, file: { note: got.length > 1 ? got.length + ' quizzes added. "' + (got[0].name || 'Untitled quiz') + '" is open now.' : '"' + (got[0].name || 'Untitled quiz') + '" is open now.', good: true } });
    } catch (e) { this.setState({ file: { ...this.now().file, note: '', bad: 'That does not look like a Fun Bit file. Nothing was changed.' } }); }
  }
  fileVals(s, set, quiz, qn, fresh) {
    const f = s.file || {};
    return { showFile: !!s.file, fOut: !!f.out, fIn: !!s.file && !f.out && !f.good, fGood: !!f.good, fileT: f.out ? 'Save to a file' : f.good ? 'File opened' : 'Open a file', fileNote: f.note || '', hasFNote: !!f.note, fileBad: f.bad || '', hasFBad: !!f.bad, fileName: f.name || '', fileText: f.text && f.text.length > 300000 ? '' : f.text || '', canCopy: !!f.out && (f.text || '').length <= 300000, copyT: f.copied ? 'Copied!' : 'Copy the text', pasted: f.paste || '', noPaste: !(f.paste || '').trim(),
      closeFile: () => set({ file: null }), openFile: () => set({ file: {} }), saveFile: () => this.toFile([{ ...quiz, name: qn }], qn), saveAll: () => this.toFile(s.saved, 'Fun Bit quizzes', true),
      copyFile: () => { const ok = () => set({ file: { ...f, copied: true } }), el = document.getElementById('file-text'); try { navigator.clipboard.writeText(f.text).then(ok).catch(() => { el.select(); document.execCommand('copy'); ok(); }); } catch (e) { if (el) { el.select(); document.execCommand('copy'); ok(); } } },
      pickFile: e => { const x = e.target.files && e.target.files[0]; if (x) x.text().then(t => this.fromFile(t)); }, typePaste: e => set({ file: { ...f, bad: '', paste: e.target.value } }), usePaste: () => this.fromFile(f.paste || '') };
  }
  maker(t, tweak) {
    const kind = typeOf(t), opts = t.opts || [], hints = t.hints || [], on = k => 'px btn small ' + (kind === k ? 'yellow' : 'plain');
    return {
      isBuzz: kind === 'buzz', isAll: kind === 'all', isMc: kind === 'mc', notMc: kind !== 'mc' && kind !== 'color' && kind !== 'match', isCol: kind === 'color', isPair: kind === 'pair', isMatch: kind === 'match', matchCls: on('match'), setMatch: () => tweak(t => { t.match = true; t.all = t.mc = t.color = t.pair = t.team = false; }), isTeamQ: kind === 'team', teamCls: on('team'), setTeam: () => tweak(t => { t.team = true; t.all = t.mc = t.color = t.match = t.pair = false; }), pairWarn: needsTeams(t) && this.opt('quiz', 'mode') !== 'teams', pairCls: on('pair'), clueW: t.w || '', typeW: e => { const v = e.target.value; tweak(t => { t.w = v; }); }, setPair: () => tweak(t => { t.pair = true; t.all = t.mc = t.color = t.match = t.team = false; }), colCls: on('color'), buzzCls: on('buzz'), allCls: on('all'), mcCls: on('mc'),
      setBuzz: () => tweak(t => { t.all = t.mc = t.color = t.pair = t.match = t.team = false; }), setAll: () => tweak(t => { t.all = true; t.mc = t.color = t.pair = t.match = t.team = false; }), setCol: () => tweak(t => { t.color = true; t.all = t.mc = t.pair = t.match = t.team = false; if (!t.hex) { t.hsl = { h: 190, s: 70, l: 55 }; t.hex = hexOf(t.hsl); } }), setMc: () => tweak(t => { t.mc = true; t.all = t.color = t.pair = t.match = t.team = false; if (!t.opts) { t.opts = [t.a, '', '', '']; t.ok = 0; } }),
      typeHelp: { match: 'Two players per team each write an answer, without seeing the other one. If both write the same word, the team gets the points.', team: 'Each team shares one text field. Everyone on the team can type in it, and the team agrees on one answer.', pair: 'One random player per team writes a clue. You check it, then show it to the rest of the team. They have to answer.', buzz: 'The first player to buzz gets to answer.', all: 'Every player types an answer. Only the game host sees them.', mc: 'Every player picks one choice. The points are added automatically.', color: 'Every player mixes a color. The closest one gets the points automatically.' }[kind],
      ...(kind === 'color' ? this.picker(t.hsl, c => { this.setState({ hexT: null }); tweak(t => { t.hsl = c; t.hex = hexOf(c); }); }) : {}), hexText: this.now().hexT === null || this.now().hexT === undefined ? t.hex || '' : this.now().hexT,
      typeHex: e => { const v = e.target.value.toUpperCase().replace(/[^#0-9A-F]/g, ''), full = v[0] === '#' ? v : '#' + v; this.setState({ hexT: v }); if (/^#[0-9A-F]{6}$/.test(full)) tweak(t => { t.hex = full; t.hsl = hslOf(full); }); },
      timeHelp: t.time === undefined ? 'Uses the game settings' : t.time ? 'Only for this question' : 'No clock for this question', timeOpts: [[undefined, 'Default'], [0, 'No limit'], [15, '15'], [30, '30'], [60, '60']].map(([v, label]) => ({ label, on: t.time === v, cls: 'px btn small ' + (t.time === v ? 'yellow' : 'plain'), go: () => tweak(t => { if (v === undefined) delete t.time; else t.time = v; }) })),
      optRows: opts.map((v, i) => ({ t: v, k: LET[i], label: 'Choice ' + LET[i], ok: t.ok === i, no: t.ok !== i, okCls: 'px btn small sq ' + (t.ok === i ? 'mint' : 'plain'), okL: 'Choice ' + LET[i] + ' is right', dropL: 'Remove choice ' + LET[i], canDrop: opts.length > 2,
        pick: () => tweak(t => { t.ok = i; }), type: e => { const v = e.target.value; tweak(t => { t.opts[i] = v; }); }, drop: () => tweak(t => { t.opts.splice(i, 1); if (t.ok > i || t.ok >= t.opts.length) t.ok = Math.max(0, t.ok - 1); }) })),
      canAddOpt: opts.length < 6, addOpt: () => tweak(t => { t.opts.push(''); }),
      hintRows: hints.map((v, i) => ({ t: v, n: i + 1, label: 'Hint ' + (i + 1), ph: i ? 'A bit easier...' : 'Start with a tricky one', dropL: 'Remove hint ' + (i + 1), type: e => { const v = e.target.value; tweak(t => { t.hints[i] = v; }); }, drop: () => tweak(t => { t.hints.splice(i, 1); }) })),
      canAddHint: hints.length < 5, addHintT: hints.length ? 'Add another hint' : 'Add a hint', addHint: () => tweak(t => { t.hints = (t.hints || []).concat(''); })
    };
  }
  // Big screen: the TV shows what everyone may see. It never gets the secret answers, the typed answers or the bets.
  tvVals(s, o) {
    const { team, sides, T, teams, gh, my, amGH, phone, isHost, isQuiz, set } = o, on = !!s.tv, play = on && s.screen === 'play', betting = play && s.fin === 'bet' && !s.done, big = isQuiz && !!this.opt('quiz', 'screen'), mayPick = o.mineTurn && !s.want && !s.spin && !s.fin;
    const say = s.shown || (o.live && !s.asked && !o.cur && !s.buzz.length) ? '' : o.over && !o.cur ? "Time's up!" : o.cur ? o.cur.auto ? o.curName + (teams ? ' have' : ' has') + ' to answer this one.' : o.curName + ' buzzed first!' : s.q && !s.q.fin && this.cellAt(s).pair && !Object.keys(s.given).length ? s.asked ? 'One player per team is writing a clue.' : '' : o.group ? s.asked ? o.done : '' : !s.q || !this.canBuzz(s).length ? 'Nobody is left to buzz.' : s.buzz.length ? 'Wrong! Buzzers are open again.' : 'Grab your phone and buzz!';
    return { onTv: on, tvLobby: on && s.screen === 'lobby', tvPlay: play, tvBoard: play && !s.q && !betting && !s.done, tvQ: play && !!s.q && !s.done, tvBet: betting, tvDone: play && s.done, tvScores: play && !s.done, tvPeek: s.tv === 'peek', closeTv: () => set({ tv: '' }), openTv: () => set({ tv: 'peek', dlg: '' }),
      tvSay: say, tvHasSay: !!say, tvSayCls: 'say2 pf' + (o.cur ? ' hot' : ''), tvCount: team.length + '/' + MAX,
      tvTeam: team.map((p, i) => { const t = T.find(x => x.members.some(m => m.name === p.name)); return { name: p.name, av: draw(p.look), delay: -i * 0.3 + 's', sub: p === gh ? 'Game host' : teams ? t ? t.name : 'No team yet' : p.ready ? 'Ready' : 'Not ready', ok: p !== gh && p.ready, cls: 'px tvp' + (teams && t && p !== gh ? t.cls : '') }; }),
      showTvl: big && s.screen === 'lobby', tvHost: isHost, tvGuest: !isHost, tvBtn: big && amGH, seeBoard: !phone || mayPick, lookUp: phone && !mayPick };
  }
  // Betting before the final question. Bets stay secret until the answer is shown.
  betVals(s, sides, my, teams, amGH, gh, avs, card, score) {
    const on = s.screen === 'play' && s.fin === 'bet' && !s.done, bets = s.bets || {}, has = x => bets[x.id] !== undefined, max = on && my ? this.maxBet(my.id) : 0, have = my ? score(my) : 0, low = !this.opt('quiz', 'below');
    const v = Math.max(0, Math.min(max, s.bet === null || s.bet === undefined ? Math.round(max / 100) * 50 : s.bet)), put = n => () => this.setState({ bet: Math.max(0, Math.min(max, n)) }), mine = !!my && has(my), n = sides.filter(has).length, half = Math.round(max / 20) * 10;
    const pre = [['Nothing', 0], ['Half', half], [max > have ? 'Max' : 'All in!', max]];
    return { onBet: on, betTopic: ((s.quiz.last || {}).topic || '').trim() || 'A surprise', betMe: on && !amGH && !!my && !mine, betIn: on && !amGH && mine, betV: v, betMax: max, betSt: { background: 'linear-gradient(90deg,#FFD23F ' + (max ? v / max * 100 : 0) + '%,#fff 0)' },
      betQ: teams ? 'How much does your team bet?' : 'How much do you bet?', betNote: (teams ? 'Your team has ' : 'You have ') + num(have) + ' points. You can bet up to ' + max + '.', betWin: num(have + v), betLose: num(low ? Math.max(Math.min(0, have), have - v) : have - v),
      betSlide: e => { const x = +e.target.value; this.setState({ bet: x }); }, betDec: put(v - 50), betInc: put(v + 50), betLow: v <= 0, betTop: v >= max, betPre: pre.map(([label, x]) => ({ label, on: v === x, cls: 'px btn small ' + (v === x ? 'yellow' : 'plain'), go: put(x) })),
      betSend: () => this.go({ bets: { ...bets, [my.id]: v } }), betMine: mine ? (teams ? 'Your team bet ' : 'You bet ') + bets[my.id] + '.' : '', betRedo: () => { const b = { ...bets }, was = b[my.id]; delete b[my.id]; this.go({ bets: b, bet: was }); },
      betList: sides.filter(x => !this.opt('quiz', 'screen') || amGH || s.tv || x === my).map(x => ({ ...card(x), sub: has(x) ? 'Bet is in' : 'Still thinking...', isIn: has(x), cls: 'px jd' + (has(x) ? ' r' : '') })),
      betSay: n + ' of ' + sides.length + ' have bet.' + (amGH ? n < sides.length ? ' Anyone without a bet plays for 0.' : ' Lock the bets when you are ready.' : n < sides.length ? '' : ' ' + gh.name + ' is about to show the question.'),
      lockBets: () => this.lockBets(), skipLast: () => this.go({ done: true, fin: '', ...this.noQ }) };
  }
  backVals(s, b, bi, sides, set) {
    const on = s.screen === 'play' && !!s.back, [, c, r] = (s.back || '0-0-0').split('-').map(Number), t = on ? b.cats[c].cells[r] : null, log = (s.log || {})[s.back] || {}, rows = sides.filter(x => log[x.id] && log[x.id].d);
    const bring = undo => () => { const used = { ...s.used }, all = { ...s.log }, scores = { ...s.scores }; delete used[s.back]; delete all[s.back]; if (undo) rows.forEach(x => { scores[x.id] = (scores[x.id] || 0) - log[x.id].d; }); this.go({ used, log: all, scores, back: '', want: null }); };
    return { showBack: on, backT: t ? (b.cats[c].name || 'Category ' + (c + 1)) + ' for ' + t.p + ' goes back on the board.' : '', backQ: t ? t.q : '', backHas: rows.length > 0, backNone: !rows.length, backRows: rows.map(x => ({ n: x.name, d: (log[x.id].d > 0 ? '+' : '') + num(log[x.id].d), cls: 'pf num' + (log[x.id].d < 0 ? ' neg' : '') })), backUndo: bring(true), backKeep: bring(false), backNo: () => set({ back: '' }) };
  }
  quizVals(s, team, isHost, set) {
    const game = GAMES.find(g => g.id === s.pick) || GAMES[0], isQuiz = s.pick === 'quiz', quiz = s.quiz, qn = quiz.name.trim() || 'Untitled quiz';
    const boss = team.find(p => p.host) || team[0], gh = team.find(p => p.name === (s.set.quiz || {}).host) || boss, amGH = !!gh.me && !s.tv, phone = !!this.opt('quiz', 'screen') && !amGH && !s.tv, crew = team.filter(p => p !== gh).map((p, i) => ({ ...p, i }));
    const teams = this.opt('quiz', 'mode') === 'teams', T = Array.from({ length: this.opt('quiz', 'teams') }, (_, i) => ({ id: 't' + i, name: TEAMS[i], cls: ' tm' + i, members: crew.filter(p => this.teamIdx(p, s) === i) }));
    const sides = teams ? T.filter(t => t.members.length) : crew.map(p => ({ id: p.name, name: p.name, cls: '', members: [p] })), my = s.tv ? undefined : sides.find(x => x.members.some(m => m.me)), me = team.find(p => p.me);
    this.ctx = { gh, amGH: !!gh.me, sides, crew };
    const homeless = teams && !amGH && !my && !s.tv, sideName = id => (sides.find(x => x.id === id) || { name: '' }).name;
    const val = d => d.type === 'player' ? gh.name : this.opt(game.id, d.key), minus = this.opt('quiz', 'minus');
    // Boards with team questions can only be played in teams.
    const badB = teams || !isQuiz ? [] : clueBoards(quiz), badT = (badB.length > 1 ? 'Boards ' : 'Board ') + badB.join(', ').replace(/, (\d+)$/, ' and $1') + (badB.length > 1 ? ' are' : ' is');
    const setTab = SETTABS.some(t => t.k === s.setTab) ? s.setTab : 'quiz', rows = (game.settings || []).filter(d => (d.tab || 'extras') === setTab && (!d.when || d.when(k => this.opt(game.id, k)))).map(d => {
      const v = val(d), off = d.key === 'below' && minus === 'none', go = x => () => this.put(game.id, d.key, x);
      return { label: d.label, help: d.helps ? d.helps[v] : off ? 'Only matters when wrong answers cost points.' : d.key === 'mode' && badB.length ? badT + ' not eligible for solo.' : d.key === 'final' && v && !hasLast(quiz) ? 'This quiz has no final question yet. Write one in the board maker.' : d.key === 'minus' && v !== 'none' ? 'A wrong 400 costs ' + (v === 'half' ? 200 : 400) + ' points.' : d.help,
        isChoice: d.type === 'choice', isNum: d.type === 'number', isToggle: d.type === 'toggle', isPlayer: d.type === 'player',
        opts: d.type === 'choice' ? d.options.map(([k, label]) => ({ label, on: v === k, go: go(k), cls: 'px btn small ' + (v === k ? 'yellow on' : 'plain') }))
          : d.type === 'player' ? team.map(p => ({ label: p.me ? p.name + ' (you)' : p.name, av: draw(p.look), on: p === gh, go: go(p.name), cls: 'px whob' + (p === gh ? ' on' : '') })) : [],
        val: d.type === 'toggle' ? (v && !off ? 'On' : 'Off') : v, on: !!v && !off, off, sw: 'px switch pf' + (v && !off ? ' on' : ''), flip: go(!v),
        min: v <= d.min, max: v >= d.max, dec: go(v - 1), inc: go(v + 1) };
    });
    const sum = (isQuiz ? [plural(quiz.boards.length, 'board')] : []).concat((game.settings || []).filter(d => d.say && !(d.key === 'below' && minus === 'none')).map(d => d.say(val(d))), isQuiz ? ['Game host: ' + gh.name] : []).filter(Boolean).join(', ');
    const editing = s.screen === 'edit', bi = editing ? Math.min(s.tab, quiz.boards.length - 1) : s.pb, b = quiz.boards[bi];
    const isWant = (c, r) => !editing && !!s.want && s.want.c === c && s.want.r === r;
    const exOk = c => !!c.ex && this.usable(c.ex), anyEx = !editing && amGH && b.cats.slice(0, b.cols).some(exOk);
    const cols = b.cats.slice(0, b.cols).map((c, ci) => ({ exEdit: editing, exAdd: !(c.ex && c.ex.q.trim()), exSet: !!(c.ex && c.ex.q.trim()), exT: c.ex && c.ex.q.trim() ? 'Example' : 'Add example', exCls: 'px btn small exb ' + (c.ex && c.ex.q.trim() ? 'sky' : 'plain'), exL: 'Example question for ' + (c.name || 'Category ' + (ci + 1)), goEx: () => set({ cell: { c: ci, ex: true } }),
      exPlay: anyEx && exOk(c), exGap: anyEx && !exOk(c), exSeen: !!(s.exSeen || {})[bi + '-' + ci], playEx: () => this.openTile({ c: ci, ex: true }), name: c.name, shown: c.name || 'Category ' + (ci + 1), label: 'Category ' + (ci + 1),
      type: e => { const v = e.target.value; this.edit((q, x) => { x.cats[ci].name = v; }); },
      tiles: c.cells.slice(0, b.rows).map((t, ri) => { const has = editing ? !!t.q.trim() : this.usable(t), used = !!s.used[bi + '-' + ci + '-' + ri] || !has, back = !editing && amGH && has && used;
        return { p: t.p, pp: used && !back ? '' : t.p, back, q: has ? t.q : 'Empty', empty: !has, off: (used && !back) || !(amGH || (my && my.id === s.turn && !s.want && !s.spin)), want: isWant(ci, ri), by: sideName(s.turn), bz: has && typeOf(t) === 'buzz', al: has && typeOf(t) === 'all', mc: has && typeOf(t) === 'mc', pr: has && typeOf(t) === 'pair', tt: has && typeOf(t) === 'team', wm: has && typeOf(t) === 'match', cl: has && !!t.color, hi: hintsOf(t).length > 0, mi: !!t.m && t.m.k === 'pic', ma: !!t.m && t.m.k === 'snd', mv: !!t.m && t.m.k === 'vid', aria: (c.name || 'Category ' + (ci + 1)) + ', ' + t.p + ' points' + (editing ? has ? t.match ? ', word match' : t.team ? ', every team types' : t.pair ? ', team clue' : t.color ? ', color' : t.mc ? ', multiple choice' : t.all ? ', everyone types' : ', buzzer' : ', empty' : used ? back ? ', done, bring back' : ', done' : ''),
          cls: 'px tile t' + ci % 6 + (editing ? has ? '' : ' blank' : used ? back ? ' used back' : ' used' : isWant(ci, ri) ? ' want' : ''),
          go: () => editing ? set({ cell: { c: ci, r: ri } }) : back ? set({ back: bi + '-' + ci + '-' + ri }) : amGH ? this.openTile({ c: ci, r: ri }) : this.go({ want: { c: ci, r: ri } }) }; }) }));
    const lims = (k, n) => ({ [k]: n, [k + 'Min']: n <= LIM[k][0], [k + 'Max']: n >= LIM[k][1], [k + 'Dec']: () => this.edit((q, x) => { x[k]--; }), [k + 'Inc']: () => this.edit((q, x) => { x[k]++; }) });
    const cell = editing && s.cell ? s.cell : null, cc = cell && !cell.fin ? b.cats[cell.c] : null, isLast = !!cell && !!cell.fin, inEx = !!cell && !!cell.ex, ct = inEx ? cc.ex || newEx() : isLast ? quiz.last || newLast() : cell ? cc.cells[cell.r] : { q: '', a: '', p: 0 };
    const tweak = fn => this.edit((q, x) => fn(cell.fin ? q.last : cell.ex ? (x.cats[cell.c].ex = x.cats[cell.c].ex || newEx()) : x.cats[cell.c].cells[cell.r]));
    const media = (k, m) => ({ [k + 'Img']: !!m && m.k === 'pic', [k + 'Aud']: !!m && m.k === 'snd', [k + 'Vid']: !!m && m.k === 'vid', [k + 'Src']: m ? m.u : '' });
    const file = k => e => { const f = e.target.files && e.target.files[0]; if (f) { const u = URL.createObjectURL(f); tweak(t => { t.m = { k, u, n: f.name }; }); } };
    const fresh = q => ({ quiz: q, tab: 0, dirty: false, sure: '' });
    const save = () => { const q = { ...copyOf(quiz), name: qn }, i = s.saved.findIndex(v => v.id === q.id); set({ quiz: q, dirty: false, saved: i < 0 ? s.saved.concat(q) : s.saved.map(v => v.id === q.id ? q : v) }); };
    const asked0 = s.q && s.screen === 'play' ? this.cellAt(s) : { q: '', a: '', p: 0 }, bon = s.screen === 'play' ? this.bonusAt(s) : '', asked = bon === 'x2' ? { ...asked0, p: asked0.p * 2 } : asked0, cut = minus === 'none' || bon === 'safe' ? 0 : minus === 'half' ? asked.p / 2 : asked.p, score = p => s.scores[p.id] || 0, nc = p => 'pf num' + (score(p) < 0 ? ' neg' : '');
    const avs = x => x.members.slice(0, 4).map((m, i) => ({ av: draw(m.look), delay: -i * 0.3 + 's' }));
    const card = x => ({ label: x === my ? x.name + (teams ? ' (yours)' : ' (you)') : x.name, avs: avs(x), score: num(score(x)), numCls: nc(x) });
    const cur = this.current(s), mcq = typeOf(asked) === 'mc', colq = !!asked.color, pq = typeOf(asked) === 'pair', tq = typeOf(asked) === 'team', wq = typeOf(asked) === 'match', group = !!asked.all || mcq || colq || pq || tq || wq, live = !!s.q && !group, open = live && !cur && !s.shown, may = live && this.canBuzz(s).some(x => my && x.id === my.id), over = s.left === 0 && s.asked && !s.shown, free = this.opt('quiz', 'spam') === 'free', auto = !!cur && !!cur.auto, first = s.buzz[0], tl = s.asked && s.q ? this.limit(asked) : 0, curName = cur ? cur.who + (teams && !cur.auto ? ' (' + sideName(cur.id) + ')' : '') : '';
    const clues = s.clues || {}, given = s.given || {}, writer = my && pq ? s.writers[my.id] : '', amW = !!writer && writer === me.name, gave = !!my && !!given[my.id], alone = !!my && my.members.length < 2, won = Object.keys(s.marks).filter(k => k[0] === 'b' && s.marks[k].k === 'r').map(k => s.marks[k].side)[0], canSteal = bon === 'steal' && !!won && !s.stole && sides.length > 1;
    const duo = wq && my ? s.duo[my.id] || [] : [], inDuo = wq && !!my && duo.includes(me.name), myWord = wq ? s.words[me.name] || '' : '', both = l => l.join(' and ');
    const mineTurn = !!my && my.id === s.turn, tn = sideName(s.turn), wc = s.want ? (b.cats[s.want.c].name || 'Category ' + (s.want.c + 1)) + ' for ' + b.cats[s.want.c].cells[s.want.r].p : '';
    const isEx = !!s.q && !!s.q.ex, isFin = !!s.q && !!s.q.fin, stat = s.fin ? 'The final question!' : s.spin ? 'Who starts?' : !this.free(s).length ? 'This board is done!' : !s.turn ? amGH ? 'Press "Who starts?" to choose who goes first.' : gh.name + ' is about to choose who starts.'
      : s.want ? amGH ? tn + ' picked ' + wc + '. Press that tile to open it.' : (mineTurn ? (teams ? 'Your team' : 'You') : tn) + ' picked ' + wc + '.' : mineTurn ? teams ? 'Your team is up! Pick a tile.' : 'Your turn! Pick a tile.' : tn + (teams ? ' are' : ' is') + ' choosing a tile.';
    const again = s.from > 0 || (first && first.auto) ? s.from > 0 && s.buzz.length === s.from : false;
    const done = sides.filter(x => s.answers[x.id]).length + ' of ' + sides.length + ' have answered';
    const tips = hintsOf(asked), allRows = !(s.asked || live) ? [] : (mcq || (colq && !amGH)) && !s.shown ? [] : group ? (colq && s.shown ? sides.slice().sort((x, y) => (s.answers[x.id] ? gap(s.answers[x.id], asked.hex) : 9) - (s.answers[y.id] ? gap(s.answers[y.id], asked.hex) : 9)) : sides).map(x => ({ x, key: x.id })) : s.buzz.map((z, i) => ({ x: sides.find(x => x.id === z.id), key: 'b' + z.n, z, i })).filter(e => e.x).reverse(), inJudge = phone ? allRows.filter(e => e.x === my) : allRows;
    const say = isFin && amGH && s.shown && inJudge.some(j => !s.marks[j.key]) ? 'Mark every answer to see who won.' : !(s.asked || live) || s.shown ? '' : over && !cur ? !amGH && live ? '' : "Time's up!" + (amGH && group ? ' ' + done + '.' : '') : colq ? amGH ? done + '. Show the answer to see who is closest.' : my && s.answers[my.id] ? 'Sent! ' + done + '.' : 'Mix the color you think it is!' : wq ? amGH ? done + '. Show the answer to see who matched.' : !my ? '' : !duo.length ? 'Word match needs two players on a team. You sit this one out.' : !inDuo ? both(duo) + ' play this one. No helping!' : myWord ? s.answers[my.id] ? 'You both answered! Did you match?' : 'Sent! Waiting for ' + duo.find(n => n !== me.name) + '.' : 'Write what you think ' + duo.find(n => n !== me.name) + ' writes!' : tq ? amGH ? 'Only you can see these answers.' : !my ? '' : s.answers[my.id] ? 'Locked in! Only ' + gh.name + ' can see it.' : 'Talk it over and agree on one answer.' : pq ? amGH ? sides.some(x => clues[x.id] && !given[x.id]) ? 'Check the clue, then show it to the team.' : sides.every(x => given[x.id]) ? 'Only you can see these answers.' : 'The writers are busy.' : !my ? '' : amW && !gave ? clues[my.id] ? 'Sent! Only ' + gh.name + ' can see it for now.' : 'Write your clue. Only ' + gh.name + ' sees it first.' : amW && !alone ? 'No helping! Your team answers now.' : gave ? s.answers[my.id] ? 'Sent! Only ' + gh.name + ' can see it.' : 'Read the clue and answer!' : writer + ' is writing a clue for you...' : mcq ? amGH ? done + '. Show the answer to hand out the points.' : my && s.answers[my.id] ? done + '. You can still change yours.' : 'Pick your answer!' : asked.all ? amGH ? 'Only you can see these answers.' : my && s.answers[my.id] ? 'Sent! Only ' + gh.name + ' can see what you wrote.' : ''
      : auto ? (!amGH && my && my.id === cur.id ? (teams ? 'Your team has' : 'You have') + ' to answer this one. Say it out loud!' : curName + (teams ? ' have' : ' has') + ' to answer this one.') + (over ? " Time's up!" : '')
      : cur ? (!amGH && my && my.id === cur.id ? s.buzz.length - s.from === 1 ? 'You buzzed first! Say your answer out loud.' : 'Your turn! Say your answer out loud.' : curName + (s.buzz.length - s.from === 1 ? ' buzzed first!' : ' buzzed next!'))
      : again && this.canBuzz(s).length ? may && !amGH ? 'Buzzers are open again. Go for it!' : 'Buzzers are open again for everyone.' : !this.canBuzz(s).length ? first && first.auto && !s.from ? amGH ? 'Wrong! Want to give the others a chance?' : 'Wrong!' : 'Nobody is left to buzz.' : amGH ? s.buzz.length ? free ? 'Wrong! Buzzers are open again.' : 'Wrong! Buzzers are open again for everyone else.' : 'Buzzers are open.' : !may ? 'You already buzzed. The others can try now.' : s.buzz.length ? 'Wrong! Buzzers are open again.' : 'Buzz first, then say your answer out loud.';
    const left = this.free(s).length, last = s.pb + 1 >= quiz.boards.length;
    const rank = sides.slice().sort((x, y) => score(y) - score(x)), top = rank.filter(p => score(p) === score(rank[0]));
    const written = filled(b), total = b.cols * b.rows, questions = quiz.boards.reduce((n, x) => n + x.cats.slice(0, x.cols).reduce((m, c) => m + c.cells.slice(0, x.rows).filter(t => this.usable(t)).length, 0), 0), drop = 'board' + bi;
    this.space = s.screen === 'play' && !amGH && my && live && !s.shown ? () => { if (open && may) this.buzz(my.id, me.name); } : null;
    // Game host: space does the next step (show the question, then every hint, then the answer). It waits while someone who buzzed is not marked yet.
    const step = !amGH || s.screen !== 'play' || !s.q || s.done || s.shown || s.fixing || s.moving || s.sndOpen || (cur && !auto) ? '' : !s.asked ? 'show' : s.tips < tips.length ? 'hint' : cur ? '' : 'reveal';
    if (step) this.space = () => { const t = Date.now(); if (t - (this.lastStep || 0) < 500) return; this.lastStep = t; if (step === 'show') this.go({ asked: true }); else if (step === 'hint') this.go({ tips: s.tips + 1 }); else this.reveal(); };
    const reacts = !!this.opt('quiz', 'react') && !amGH && !s.tv && s.screen === 'play', pods = [1, 0, 2].filter(i => rank[i]).map(i => { const x = rank[i], pos = rank.findIndex(y => score(y) === score(x)) + 1; return { ...card(x), pos, cls: 'pod p' + (i + 1), bar: 'px podb h' + pos }; }), prizes = s.done ? this.awards(s, sides) : [];
    return {
      notElig: badB.length > 0, eligT: badT + ' not eligible', eligD: (badB.length > 1 ? 'They have' : 'It has') + ' team questions, and those only work in teams.', eligHere: editing && badB.includes(bi + 1), eligHereT: 'Board ' + (bi + 1) + ' is not eligible for a solo game, because it has team questions.', goTeams: () => this.put('quiz', 'mode', 'teams'),
      onEdit: editing, onPlay: s.screen === 'play' && !s.tv, ...this.tvVals(s, { team, sides, T, teams, gh, my, amGH, phone, isHost, isQuiz, set, cur, curName, over, group, live, done, stat, mineTurn, score, avs }), isQuiz, setRows: rows, footSum: s.pick ? sum : '', hasSet: !!s.pick, ghName: isQuiz ? gh.name : '', noQuestions: isQuiz && !questions,
      showSet: s.screen === 'lobby' && s.dlg === 'settings', showLoad: s.dlg === 'load',
      setTabs: SETTABS.map(t => ({ label: t.label, d: t.d, vb: '0 0 ' + t.w + ' ' + t.h, st: { width: t.w * 2 + 'px', height: t.h * 2 + 'px' }, on: t.k === setTab, cls: 'px btn small stab ' + (t.k === setTab ? 'yellow' : 'plain'), go: () => set({ setTab: t.k }) })), tabQuiz: isQuiz && setTab === 'quiz',
      openSet: () => set({ dlg: 'settings' }), closeDlg: () => set({ dlg: '' }), resetSet: () => set({ set: { ...s.set, [game.id]: {} } }),
      openLoad: () => set({ dlg: 'load', sure: '' }), closeLoad: () => set({ dlg: editing ? '' : 'settings' }),
      quizName: qn, rawName: quiz.name, quizInfo: infoOf(quiz) + (s.dirty ? ', not saved' : ''), dirty: s.dirty, clean: !s.dirty, saveState: s.dirty ? 'Not saved' : 'Saved', stateCls: 'state' + (s.dirty ? ' todo' : ''),
      toEdit: () => set({ screen: 'edit', dlg: '', cell: null }), newQuiz: () => set({ ...fresh({ id: 'q' + Date.now(), name: '', boards: [blank()] }), dirty: true, screen: 'edit', dlg: '', cell: null }),
      typeQuiz: e => { const v = e.target.value; this.edit(q => { q.name = v; }); }, save, useQuiz: () => set({ screen: 'lobby', dlg: 'settings', setTab: 'quiz' }), leaveEdit: () => set({ screen: 'lobby', dlg: '' }),
      savedList: s.saved.map(v => { const sure = s.sure === v.id; return { name: v.name, info: infoOf(v) + (clueBoards(v).length ? ', needs teams' : ''), sure, calm: !sure, delLabel: (sure ? 'Really delete ' : 'Delete ') + v.name, delCls: 'px btn small ' + (sure ? 'red' : 'plain sq'),
        grid: { gridTemplateColumns: 'repeat(' + Math.min(v.boards[0].cols, 5) + ', 1fr)' }, mini: Array.from({ length: Math.min(v.boards[0].cols, 5) * 3 }, (_, i) => ({ cls: 't' + i % Math.min(v.boards[0].cols, 5) })),
        del: () => sure ? set({ saved: s.saved.filter(x => x.id !== v.id), sure: '', dirty: s.dirty || v.id === quiz.id }) : set({ sure: v.id }), toFile: () => this.toFile([v], v.name), fileL: 'Save ' + v.name + ' to a file', load: () => set({ ...fresh(copyOf(v)), dlg: editing ? '' : 'settings' }) }; }), noSaved: !s.saved.length,
      tabs: quiz.boards.map((_, i) => ({ label: 'Board ' + (i + 1), on: i === bi, cls: 'px btn small ' + (i === bi ? 'yellow' : 'plain'), go: () => set({ tab: i, sure: '' }) })),
      canAdd: quiz.boards.length < LIM.boards, addBoard: () => { this.edit(q => { q.boards.push(blank()); }); set({ tab: quiz.boards.length }); },
      canDrop: quiz.boards.length > 1, dropSure: s.sure === drop, dropCalm: s.sure !== drop, dropCls: 'px btn small ' + (s.sure === drop ? 'red' : 'plain sq'),
      dropBoard: () => s.sure === drop ? (this.edit(q => { q.boards.splice(bi, 1); }), set({ tab: Math.max(0, bi - 1) })) : set({ sure: drop }),
      ...lims('cols', b.cols), ...lims('rows', b.rows), qcols: cols, fillNote: written + ' of ' + total + ' tiles written' + (written < total ? '. Empty tiles stay out of the game.' : '.'),
      onCell: !!cell, ...this.maker(ct, tweak),
      noMedia: !ct.m, hasMedia: !!ct.m, ...media('ed', ct.m), edKind: ct.m ? KINDS[ct.m.k] : '', edName: ct.m ? ct.m.n : '', addPic: file('pic'), addSnd: file('snd'), addVid: file('vid'), dropMedia: () => tweak(t => { delete t.m; }), cellCat: isLast ? 'Final question' : cell ? cc.name || 'Category ' + (cell.c + 1) : '', cellPos: inEx ? 'Example question, no points' : isLast ? 'Comes after the last board' : cell ? 'Board ' + (bi + 1) + ', column ' + (cell.c + 1) + ', row ' + (cell.r + 1) : '', cellQ: ct.q, cellA: ct.a, cellP: ct.p,
      typeQ: e => { const v = e.target.value; tweak(t => { t.q = v; }); }, typeA: e => { const v = e.target.value; tweak(t => { t.a = v; }); }, ptDec: () => tweak(t => { t.p = Math.max(50, t.p - 50); }), ptInc: () => tweak(t => { t.p = Math.min(5000, t.p + 50); }),
      isLast, notLast: !isLast, hasPts: !isLast && !inEx, inEx, canDropEx: inEx && !!cc.ex, dropEx: () => { this.edit((q, x) => { delete x.cats[cell.c].ex; }); set({ cell: null, hexT: null }); }, topic: ct.topic || '', typeTopic: e => { const v = e.target.value; tweak(t => { t.topic = v; }); },
      openLast: () => { this.edit(() => {}); set({ cell: { fin: true }, hexT: null, dirty: s.dirty }); }, lastCls: 'px btn small ' + (hasLast(quiz) ? 'mint' : 'plain'), lastT: hasLast(quiz) ? 'Final question' : 'Add final question',
      ...this.betVals(s, sides, my, teams, amGH, gh, avs, card, score),
      closeCell: () => set({ cell: null, hexT: null }), nextCell: () => { this.setState({ hexT: null }); let { c, r } = cell; r = r === undefined ? 0 : r + 1; if (r >= b.rows) { r = 0; c = (c + 1) % b.cols; } set({ cell: { c, r } }); },
      amGH, amPlayer: !amGH, headCls: 'ph2' + (amGH ? '' : ' pl2'), boardTitle: 'Board ' + (s.pb + 1) + ' of ' + quiz.boards.length, ghLine: amGH ? "You're the game host" : gh.name + ' is the game host',
      nextLabel: last ? this.finalOn() ? 'Final bet' : 'Final scores' : 'Next board', nextCls: 'px btn small ' + (left <= 0 ? '' : 'yellow'), nextBoard: () => this.next(), endGame: () => { this.clear(); set({ screen: 'lobby', dlg: '', turn: '', want: null, done: false, fin: '', ...this.noQ }); },
      scoreCards: sides.filter(x => !phone || x === my).map(x => ({ ...card(x), cls: 'px sco' + x.cls + (x === my && !teams ? ' mine' : '') + (x.id === s.turn ? ' turn' : '') })),
      stat, statCls: 'stat pf' + (mineTurn && !s.want && !s.spin ? ' myturn' : ''), spin: () => this.spin(), spinning: !!s.spin, spinCls: 'px btn small ' + (s.turn ? 'plain' : ''),
      onQ: s.screen === 'play' && !!s.q && !s.done,
      hasBon: !!bon, bonT: bon ? BON[bon][0] : '', bonD: bon ? BON[bon][1] : '', bonCls: 'px bon b' + bon,
      canSteal: canSteal && (amGH || (!!my && my.id === won)), stealWait: canSteal && !amGH && !(my && my.id === won), stealT: canSteal ? (my && my.id === won ? 'Who do you steal ' + asked.p + ' points from?' : amGH ? 'Who does ' + sideName(won) + ' steal ' + asked.p + ' points from?' : sideName(won) + ' is choosing who to steal from...') : '', stealRows: canSteal ? sides.filter(x => x.id !== won).map(x => ({ ...card(x), go: () => this.stealFrom(x.id) })) : [], didSteal: !!s.stole, stoleT: s.stole ? sideName(s.stole.by) + ' stole ' + s.stole.d + ' points from ' + sideName(s.stole.from) + '!' : '',
      qMatch: wq, wordOn: inDuo && s.asked && !s.shown && !over && !myWord, wordIn: inDuo && !!myWord && !s.shown, myWord, sendWord: e => { e && e.preventDefault && e.preventDefault(); if (s.draft.trim()) this.sendWord(my.id, me.name, s.draft); },
      qTeam: tq, shareOn: tq && !!my && s.asked && !s.shown && !over && !s.answers[my.id], shareV: my ? s.shared[my.id] || '' : '', noShare: !my || !(s.shared[my.id] || '').trim(), mates: my ? avs(my) : [],
      shareBy: !my || !s.by[my.id] ? 'Everyone on your team can type here.' : (s.by[my.id] === me.name ? 'You' : s.by[my.id]) + ' typed last.', typeShare: e => set({ shared: { ...this.now().shared, [my.id]: e.target.value }, by: { ...this.now().by, [my.id]: me.name } }), sendShare: e => { e && e.preventDefault && e.preventDefault(); const v = (this.now().shared[my.id] || '').trim(); if (v) this.go({ answers: { ...s.answers, [my.id]: v } }); },
      lockOn: tq && !!my && !!s.answers[my.id] && !s.shown, lockT: my ? s.answers[my.id] || '' : '', canRedo: tq && !!my && !!s.answers[my.id] && !s.shown && !over && !s.marks[my.id], redo: () => { const a = { ...s.answers }; delete a[my.id]; this.go({ answers: a }); },
      qPair: pq, hasTask: pq && amGH, taskT: asked.w || asked.q, clueBox: pq && gave && !s.shown, clueBy: writer + ' wrote', clueTx: my ? clues[my.id] || '' : '', showClue: pq && amW && s.asked && !s.shown && !over && !clues[my.id], sendClue: e => { e && e.preventDefault && e.preventDefault(); if (s.draft.trim()) this.go({ clues: { ...clues, [my.id]: s.draft.trim() }, draft: '' }); }, askCat: isFin ? asked.topic || 'Final question' : s.q ? b.cats[s.q.c].name || 'Category ' + (s.q.c + 1) : '', isEx, askP: isEx ? 'Example, no points' : isFin ? amGH || !my ? 'Final question' : 'Your bet: ' + this.worth(s, my.id, asked) : asked.p + ' points', closeT: isFin ? 'See final scores' : 'Back to board', closeOff: isFin && inJudge.some(j => !s.marks[j.key]), canPut: amGH && !isEx, exOff: amGH && isEx && !s.shown, putT: isFin ? 'Back to bets' : 'Put it back', askQ: amW && !gave ? asked.w || asked.q : asked.q, askA: rightOf(asked) || 'No answer written',
      showPick: colq && !amGH && !!my && s.asked && !s.shown && !over && !s.answers[my.id], ...(colq ? this.picker(s.hsl || { h: 200, s: 50, l: 50 }, c => set({ hsl: c })) : {}),
      sendColor: e => { e && e.preventDefault && e.preventDefault(); this.go({ answers: { ...s.answers, [my.id]: hexOf(s.hsl || { h: 200, s: 50, l: 50 }) } }); },
      seeColor: colq && (amGH || s.shown), trueHex: asked.hex, trueSt: colq ? { '--face': asked.hex, '--side': asked.hex, color: inkOn(asked.hex) } : {},
      showOpts: mcq && (amGH || s.asked), optTiles: !mcq ? [] : (asked.opts || []).map((t, i) => ({ t, k: LET[i] })).filter(o => o.t.trim()).map(o => { const good = o.k === LET[asked.ok], mine = !!my && s.answers[my.id] === o.k, see = amGH || s.shown;
        return { ...o, mine, right: good && see, bad: s.shown && mine && !good, off: amGH || !my || !s.asked || s.shown || over, avs: see ? sides.filter(x => s.answers[x.id] === o.k).flatMap(x => avs(x)) : [], cls: 'px opt' + (good && see ? ' good' : s.shown && mine ? ' badly' : mine ? ' mine' : ''), go: () => this.go({ answers: { ...s.answers, [my.id]: o.k } }) }; }),
      hasHints: (s.asked || live) && !phone && (amGH ? tips.length > 0 : s.tips > 0), showHint: () => this.go({ tips: s.tips + 1 }), hintList: tips.map((t, i) => ({ t, n: 'Hint ' + (i + 1), seen: amGH && i < s.tips, next: amGH && i === s.tips && !s.shown, key: step === 'hint' && i === s.tips, wait: amGH && (i > s.tips || (i === s.tips && s.shown)), cls: i < s.tips ? 'hint on' : 'hint' })).filter((h, i) => amGH || i < s.tips),
      qBuzz: !group, qAll: group && !mcq && !colq && !pq && !tq && !wq, qCol: colq, qMc: mcq, kindT: wq ? 'Word match' : tq ? 'Every team types' : pq ? 'Team clue' : colq ? 'Color' : mcq ? 'Multiple choice' : asked.all ? 'Everyone types' : first && first.auto && !s.from ? first.who + (teams ? ' answer' : ' answers') : 'Buzzer',
      hasTime: s.asked && !s.shown && s.left !== null && tl > 0, timeT: over ? "Time's up!" : cur && !auto ? s.left + ' (paused)' : s.left + ' sec', timeCls: 'px chip clock pf' + (s.left <= 5 ? ' low' : ''), barSt: { width: Math.max(0, s.left || 0) / (tl || 1) * 100 + '%' },
      canFree: amGH && !!s.q && !s.shown && !over && this.limit(asked) > 0, freeTime: () => this.go({ noTime: true, left: null }), timeGone: amGH && !!s.q && !s.shown && !!s.noTime,
      canReopen: amGH && !s.shown && !!s.q && !!(live ? s.buzz.length > s.from || over || (first && first.auto && !s.from) : over), reopenT: group ? 'Give more time' : first && first.auto && !s.from ? 'Open buzzers for everyone' : 'Reopen buzzers for everyone', reopen: () => this.reopen(), seeQ: (amGH || s.asked) && (!phone || amW), lookQ: phone && s.asked && !s.shown && !amW, hideQ: !amGH && !s.asked, readyT: live ? auto && my && cur.id === my.id ? 'Your question!' : 'Listen up!' : 'Get ready!', shout: live ? gh.name + ' is reading the question.' + (auto ? '' : ' Buzz as soon as you know it!') : gh.name + ' is about to show the question.', secretT: live ? 'Read it out loud! ' + (auto ? 'Players' : 'Players can buzz already, but they') + ' only see the question when you show it.' + (this.limit(asked) ? ' That also starts the clock.' : '') : 'Players only see "Get ready!" until you show the question.',
      ...media('ask', asked.m), seeA: !mcq && !colq && !wq && (amGH || s.shown), ansNote: s.shown ? 'The answer is' : 'Only you can see this', keyShow: step === 'show', keyReveal: step === 'reveal', canShow: amGH && !s.asked, canReveal: amGH && (s.asked || live) && !s.shown, canClose: amGH && s.shown,
      hasSay: !!say, say, sayCls: 'say2 pf' + (cur ? ' hot' : ''), showBuzz: !amGH && !!my && live && !s.shown, buzzOff: !open || !may, buzzT: open && may ? 'BUZZ!' : over && !cur ? "Time's up!" : auto ? my && cur.id === my.id ? 'Your turn!' : 'Locked' : cur && my && cur.id === my.id ? 'You buzzed!' : 'Locked', buzzMe: () => this.buzz(my.id, me.name), spaceHint: open && may && !phone,
      showType: !amGH && !!my && s.asked && (!!asked.all || (pq && gave && (!amW || alone))) && !s.shown && !over && !s.answers[my.id], draft: s.draft, noDraft: !s.draft.trim(), typeDraft: e => set({ draft: e.target.value }), sendMe: e => { e && e.preventDefault && e.preventDefault(); if (s.draft.trim()) this.go({ answers: { ...s.answers, [my.id]: s.draft.trim() } }); },
      judge: inJudge.map(({ x, key, z, i }) => { const m = s.marks[key], isR = !!m && m.k === 'r', isW = !!m && m.k === 'w', a = s.answers[x.id];
        const see = colq && a && (amGH || s.shown), near = see ? match(a, asked.hex) + '% match' : '';
        return { ...card(x), dot: !!see || !!(colq && a && my === x), dotSt: colq && a ? { background: a } : {}, ord: group || z.auto ? '' : (o => ['1st', '2nd', '3rd'][o] || o + 1 + 'th')(i - (first.auto ? 1 : 0)), label: z && teams && !z.auto ? z.who + ', ' + x.name : card(x).label, clueT: pq && clues[x.id] && (amGH || s.shown) ? s.writers[x.id] + ' wrote: ' + clues[x.id] : '', hasClue: !!(pq && clues[x.id] && (amGH || s.shown)), canGive: pq && amGH && !!clues[x.id] && !given[x.id] && !s.shown, give: () => this.go({ given: { ...given, [x.id]: true }, left: this.limit(asked0) || null }), sub: wq && !a ? !(s.duo[x.id] || []).length ? 'Needs two players' : s.shown ? 'Not finished' : (l => l.length > 1 ? both(l) + ' are writing...' : l[0] + ' is writing...')((s.duo[x.id] || []).filter(n => !s.words[n])) : pq && !a && !s.shown ? clues[x.id] ? given[x.id] ? 'Answering...' : amGH ? 'Clue is ready' : 'Clue is in' : s.writers[x.id] + ' is writing...' : group ? a ? amGH || s.shown ? (colq ? near : mcq ? 'Picked ' + a : a) + (isFin ? ', bet ' + this.worth(s, x.id, asked) : '') : 'Answered' : s.shown ? 'No answer' + (isFin ? ', bet ' + this.worth(s, x.id, asked) : '') : over ? 'Too slow' : colq ? 'Still mixing...' : mcq ? 'Still thinking...' : 'Still typing...' : 'Score ' + num(score(x)),
          cls: 'px jd' + (isR ? ' r' : isW ? ' w' : cur && z && cur.n === z.n ? ' cur' : ''), can: amGH && (isFin && s.shown ? true : mcq || colq || wq ? s.shown && !!a : !group || !!a), isR, isW, plus: isEx ? '' : '+' + this.worth(s, x.id, asked), minus: isEx ? '' : isFin ? '\u2212' + this.worth(s, x.id, asked) : cut ? '\u2212' + cut : '0', rCls: 'px btn small ' + (isR || !m ? 'mint' : 'plain'), wCls: 'px btn small ' + (isW || !m ? 'red' : 'plain'),
          rAria: x.name + ' got it right', wAria: x.name + ' got it wrong', right: () => this.mark(key, 'r'), wrong: () => this.mark(key, 'w'), res: !amGH && !!m, resT: m ? isEx ? m.k === 'r' ? colq ? 'Closest!' : wq ? 'Same word!' : 'Right!' : wq ? 'No match' : 'Wrong' : (m.k === 'r' ? colq ? 'Closest, +' : wq ? 'Same word, +' : 'Right, +' : wq ? 'No match, ' : 'Wrong, ') + (m.d ? num(m.d) : '0') : '', resCls: 'pf res ' + (isR ? 'ok' : 'no') }; }),
      show: () => this.go({ asked: true }), reveal: () => this.reveal(), closeQ: () => this.finishTile(), putBack: () => { const sc = { ...s.scores }; Object.values(s.marks).forEach(m => { sc[m.side] -= m.d; }); this.go({ scores: sc, want: null, ...(isFin ? { fin: 'bet' } : {}), ...this.noQ }); },
      showFix: s.screen === 'play' && !!s.fixing, openFix: () => set({ fixing: true, fixText: {} }), closeFix: () => set({ fixing: false }),
      fixRows: sides.map(x => { const v = score(x), put = n => set({ scores: { ...this.now().scores, [x.id]: n }, fixText: {} }), t = (s.fixText || {})[x.id];
        return { ...card(x), cls: 'px jd' + x.cls, text: t === undefined ? '' + v : t, less: () => put(v - 50), more: () => put(v + 50), lessL: 'Take 50 from ' + x.name, moreL: 'Give 50 to ' + x.name, inL: 'Score of ' + x.name,
          type: e => { const raw = e.target.value.replace(/\u2212/g, '-').replace(/(?!^-)[^0-9]/g, ''), n = parseInt(raw, 10); set({ fixText: { [x.id]: raw }, ...(isNaN(n) ? {} : { scores: { ...s.scores, [x.id]: n } }) }); } }; }),
      ...this.backVals(s, b, bi, sides, set),
      showMove: isQuiz && teams && !!s.moving && (s.screen === 'lobby' || (s.screen === 'play' && amGH)), openMove: () => set({ moving: true, fixing: false }), closeMove: () => set({ moving: false }),
      moveT: isHost || (amGH && s.screen === 'play') ? 'Move players' : 'Switch team', moveNote: s.screen === 'play' ? 'Points stay with the team. Only the player moves.' : isHost ? 'Pick a team for everyone.' : 'Pick the team you want to play for.',
      canSwitch: isQuiz && teams && !isHost && !amGH && !!my,
      moveRows: crew.filter(p => isHost || p.me || (amGH && s.screen === 'play')).map(p => { const at = this.teamIdx(p, s), last = s.screen === 'play' && at !== null && T[at].members.length < 2;
        return { label: p.me ? p.name + ' (you)' : p.name, av: draw(p.look), last, opts: T.map((t, i) => ({ name: t.name, on: i === at, off: last && i !== at, cls: 'px btn small' + (i === at ? t.cls : ' plain'), go: () => { const all = this.now().teamOf; set({ teamOf: { ...all, [p.name]: i } }); } })) }; }),
      askLeave: () => set({ leaving: true }), stay: () => set({ leaving: false }), showLeave: !!s.leaving, leaveT: s.screen === 'play' ? 'Leave the game?' : 'Leave the lobby?',
      leaveNote: (isHost && team.length > 1 ? 'The crown goes to ' + team[1].name + '. ' : '') + 'You can come back with the code X7K2P.',
      isSolo: !(isQuiz && teams), isTeams: isQuiz && teams, homeless: isQuiz && homeless, tooFew: isQuiz && teams && sides.length + crew.filter(p => this.teamIdx(p, s) === null).length < 2, moreText: team.length < MAX ? 'Waiting for ' + plural(MAX - team.length, 'more player') + '...' : '',
      groups: [{ title: 'Game host', cls: 'grp', ids: [gh.name] }].concat(T.map((t, i) => ({ title: t.name, cls: 'grp' + t.cls, ids: t.members.map(m => m.name), join: !amGH && t !== my, joinT: my ? 'Switch' : 'Join', go: () => set({ teamOf: { ...s.teamOf, [me.name]: i } }) })), crew.some(p => this.teamIdx(p, s) === null) ? [{ title: 'No team yet', cls: 'grp', ids: crew.filter(p => this.teamIdx(p, s) === null).map(p => p.name) }] : []),
      teamPicks: T.map((t, i) => ({ name: t.name, cls: 'px btn' + t.cls, go: () => set({ teamOf: { ...s.teamOf, [me.name]: i } }) })),
      mixTeams: () => { const mix = mixUp(crew), to = {}; mix.forEach((p, i) => { to[p.name] = i % T.length; }); set({ teamOf: to }); },
      pods, conf: CONF, rest: rank.slice(3).map(x => ({ ...card(x), pos: rank.findIndex(y => score(y) === score(x)) + 1, cls: 'px sco' + x.cls })), hasRest: rank.length > 3, hasPrizes: prizes.length > 0, prizes: prizes.map(p => ({ title: p.title, note: p.note, name: p.side.name, avs: avs(p.side) })), again: () => this.playQuiz(),
      reactOn: reacts, reactQ: reacts && s.shown, reacts: REACT.map((r, k) => ({ label: r.label, d: r.d, c: r.c, go: () => this.react(k, me.name) })), hasFx: s.fx.length > 0, fxRows: s.fx.map(f => f ? { d: REACT[f.k].d, c: REACT[f.k].c, name: f.who, st: { left: f.x + '%', animationName: f.odd ? 'fly1' : 'fly2', '--sway': f.sway + 'px', '--spin': f.spin + 'deg' } } : { d: '', c: 'none', name: '', st: { display: 'none' } }),
      loud: !s.mute && s.vol > 0, quiet: !!s.mute || !s.vol, showSound: !!s.sndOpen, openSound: () => set({ sndOpen: true }), closeSound: () => set({ sndOpen: false }), vol: s.vol, volT: s.mute ? 'Off' : s.vol + '%', volSt: { background: 'linear-gradient(90deg,#FFD23F ' + (s.mute ? 0 : s.vol) + '%,#fff 0)' },
      slideVol: e => { this.setSound({ vol: +e.target.value, mute: false }); clearTimeout(this.volP); this.volP = setTimeout(() => this.play('right'), 160); }, sndCls: 'px switch pf' + (s.mute ? '' : ' on'), allT: s.mute ? 'Off' : 'On', allOn: !s.mute, flipAll: () => { this.setSound({ mute: !s.mute }); if (s.mute) setTimeout(() => this.play('pick'), 60); },
      sndRows: [['buzz', 'Buzzers', 'When someone buzzes.'], ['game', 'Game sounds', 'Right, wrong, the clock and the winner.'], ['react', 'Reactions', 'Hearts, laughs and boos.']].map(([k, label, help]) => ({ label, help, on: !!s.snd[k], off: !!s.mute, t: s.snd[k] && !s.mute ? 'On' : 'Off', cls: 'px switch pf' + (s.snd[k] && !s.mute ? ' on' : ''), flip: () => this.setSound({ snd: { ...s.snd, [k]: !s.snd[k] } }) })),
      ...this.fileVals(s, set, quiz, qn, fresh),
      onDone: s.screen === 'play' && s.done, winLine: top.length > 1 ? "It's a tie!" : rank[0] ? (rank[0] === my ? teams ? 'Your team wins!' : 'You win!' : rank[0].name + (teams ? ' win!' : ' wins!')) : '', ranking: rank.map((p, i) => ({ ...card(p), hasD: !!(s.finD || {})[p.id], dT: 'Final bet: ' + (((s.finD || {})[p.id] || { d: 0 }).d > 0 ? '+' : '') + num(((s.finD || {})[p.id] || { d: 0 }).d), pos: rank.findIndex(x => score(x) === score(p)) + 1, cls: 'px sco' + p.cls + (score(p) === score(rank[0]) ? ' mine' : '') })),
      toLobby: () => { this.clear(); set({ screen: 'lobby', turn: '', want: null, done: false, fin: '', dlg: '', ...this.noQ }); }
    };
  }

  renderVals() {
    const s = this.now(), set = o => this.setState(o), stop = e => e && e.preventDefault && e.preventDefault();
    const name = s.name.trim(), inRoom = s.screen === 'lobby' || s.screen === 'play', team = s.folks.map(p => ({ ...p, me: p.name === s.as })), self = team.find(p => p.me) || team[0], isHost = !!self.host, shownName = inRoom ? self.name : name || 'Pip', hostName = (team.find(p => p.host) || team[0]).name;
    const players = team.map((p, i) => ({ ...p, av: draw(p.look), delay: -i * 0.3 + 's', label: p.me ? p.name + ' (you)' : p.name,
      cls: 'px pl' + (p.me ? ' mine' : ''), st: p.ready ? 'Ready' : 'Not ready', stCls: 'st' + (p.ready ? ' ok' : '') }));
    const pick = GAMES.find(g => g.id === s.pick) || GAMES[0], has = !!s.pick, few = has && team.length < pick.min;
    const Q = this.quizVals(s, team, isHost, set);
    players.forEach(p => { p.gh = p.name === Q.ghName; p.canKick = isHost && !p.me; p.kickL = 'Kick ' + p.name; p.kick = () => set({ kick: p.name }); if (p.canKick) p.cls += ' hask'; });
    const victim = team.find(p => p.name === s.kick);
    const groups = Q.groups.map(g => ({ ...g, members: players.filter(p => g.ids.includes(p.name)) }));
    const waiting = team.filter(p => !p.ready).length;
    const code = s.code, hasErr = !!s.err;
    return {
      showKick: s.screen === 'lobby' && !!victim, kickName: s.kick, kickAv: victim ? draw(victim.look) : [], kickNo: () => set({ kick: '' }), kickYes: () => set({ kick: '', folks: s.folks.filter(p => p.name !== s.kick) }), kicked: s.kicked && s.screen === 'choose',
      ...Q, gridCls: 'grid', groups, housed: !Q.homeless, canShuffle: Q.isTeams && isHost,
      onName: s.screen === 'name', onChoose: s.screen === 'choose', onLobby: s.screen === 'lobby' && !s.tv,
      invite: s.invite, name: s.name, shownName, nameCount: s.name.length, noName: !name, meAv: draw(inRoom ? self.look : s.look), hostName,
      showTest: inRoom && !this.props.player && (this.props.start || 'name') === 'name', testRows: team.map(p => ({ name: p.name + (p.host ? ' (host)' : ''), av: draw(p.look), on: p.me && !s.tv, cls: 'tbtn' + (p.me && !s.tv ? ' on' : ''), go: () => this.viewAs({ as: p.name, tv: '' }) })), testAdd: s.screen === 'lobby' && team.length < MAX, addTest: () => this.addTest(), testTv: Q.isQuiz && !!this.opt('quiz', 'screen'), tvCls: 'tbtn' + (s.tv ? ' on' : ''), goTv: () => this.viewAs({ tv: 'peek' }),
      goLabel: s.invite ? 'Join the party!' : "Let's go!",
      typeName: e => set({ name: e.target.value.slice(0, 12) }),
      shuffle: () => set({ look: [any(ART.bodies), any(ART.colors), any(ART.faces), any(ART.hats)] }),
      wear: [[3, 'Hat'], [0, 'Body']].map(([i, kind]) => {
        const keys = Object.keys(NAMES[i]), at = keys.indexOf(s.look[i]), to = d => () => set({ look: s.look.map((x, j) => j === i ? keys[(at + d + keys.length) % keys.length] : x) });
        return { kind, name: NAMES[i][s.look[i]], prev: to(-1), next: to(1), prevL: 'Previous ' + kind.toLowerCase(), nextL: 'Next ' + kind.toLowerCase() };
      }),
      paints: Object.keys(ART.colors).map(k => ({ name: k[0].toUpperCase() + k.slice(1), on: s.look[1] === k, cls: 'px sw' + (s.look[1] === k ? ' on' : ''), st: { '--face': ART.colors[k][0], '--side': ART.colors[k][1] }, go: () => set({ look: s.look.map((x, j) => j === 1 ? k : x) }) })),
      goName: e => { stop(e); if (name) s.invite ? this.enter('guest') : set({ screen: 'choose' }); },
      toName: () => set({ screen: 'name' }),
      host: () => this.enter('host'),
      joinOpen: s.joinOpen, joinClosed: !s.joinOpen,
      openJoin: () => set({ joinOpen: true }), closeJoin: () => set({ joinOpen: false, code: '', err: '' }),
      code, codeShort: code.length < 5, hasErr, err: s.err, codeClass: 'code' + (hasErr ? ' bad' : ''),
      cells: [0, 1, 2, 3, 4].map(i => ({ ch: code[i] || '', cls: 'px cell pf' + (i === code.length ? ' now' : '') })),
      typeCode: e => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5), err: '' }),
      tryCode: e => { stop(e); if (code === CODE) this.enter('guest'); else if (code.length === 5) set({ err: ERRORS[s.tries % ERRORS.length], tries: s.tries + 1 }); },
      isHost, isGuest: !isHost, players, count: team.length, stack: players.slice(0, 3),
      empties: Array.from({ length: MAX - team.length }, (_, i) => ({ i })),
      copy: () => this.copy(), copied: s.copied, notCopied: !s.copied, barCode: s.copied ? 'Copied!' : CODE,
      sheet: s.sheet, toggleSheet: () => set({ sheet: !s.sheet }), ppClass: 'px panel pp' + (s.sheet ? ' open' : ''),
      chev: s.sheet ? { transform: 'scaleY(-1)' } : {},
      leave: () => { this.clear(); set({ leaving: false, moving: false, dlg: '', starting: false, done: false, turn: '', want: null, ...this.noQ, screen: 'choose', sheet: false, joinOpen: false, code: '', err: '' }); },
      games: GAMES.map(g => ({ ...g, soon: !!g.soon, live: !g.soon, on: has && g.id === s.pick, off: !!g.soon || !isHost, count: g.min + '\u2013' + g.max + ' players',
        cls: 'px card' + (g.soon ? ' soon' : isHost ? ' can' : '') + (has && g.id === s.pick ? ' on' : ''), pick: () => set({ pick: g.id }) })),
      pickTag: isHost ? 'Picked!' : "Host's pick", pick, hasPick: has,
      footTitle: has ? pick.title : 'No game picked yet',
      footNote: !has ? 'Tap a card to choose one.' : team.length === 1 ? 'Waiting for friends to join.' : Q.noQuestions ? 'This quiz has no questions yet.' : Q.notElig ? Q.eligT + ' for solo.' : few ? 'Needs ' + pick.min + ' players. You have ' + team.length + '.' : Q.tooFew ? 'You need players in at least 2 teams.' : Q.homeless ? 'You have no team yet.' : few ? 'Needs ' + pick.min + ' players. You have ' + team.length + '.' : waiting ? waiting + ' not ready yet' : 'Everyone is ready!',
      cantStart: !has || few || Q.noQuestions || Q.notElig || Q.tooFew, start: () => { this.clear(); this.count(3); },
      starting: s.starting, tick: s.tick, counting: s.tick > 0, landed: s.tick <= 0,
      stop: () => { this.clear(); set({ starting: false }); },
      meReady: self.ready, toggleReady: () => set({ folks: s.folks.map(p => p.name === s.as ? { ...p, ready: !p.ready } : p) }), readyLabel: self.ready ? 'Ready!' : "I'm ready!",
      readyCls: 'px btn big ' + (self.ready ? 'mint' : 'yellow')
    };
  }
}
