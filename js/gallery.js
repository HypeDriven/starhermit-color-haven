import { CONTENT_VERSION, tierSpec } from './content.js';
import { rngFromSeed } from './rules.js';

const PAPER = 0xf2e4c9, BLUE = 0x648eab, INK = 0x34476a, RED = 0xb75043;
const GOLD = 0xd9a74c, MOSS = 0x668052, PINE = 0x3d675d, WOOD = 0x815d4e;
const SNOW = 0xeaf1ef, CLAY = 0xbd785b, LILAC = 0x9b81a5;
const COLOR_NAMES = {
  [PAPER]: 'Cream', [BLUE]: 'Sky', [INK]: 'Blue', [RED]: 'Coral', [GOLD]: 'Amber', [MOSS]: 'Leaf',
  [PINE]: 'Teal', [WOOD]: 'Cocoa', [SNOW]: 'Snow', [CLAY]: 'Clay', [LILAC]: 'Violet',
};

const rect = (left, top, width, height) => (x, y) => x >= left && x < left + width && y >= top && y < top + height;
const oval = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const peak = (cx, top, base, radius) => (x, y) => y >= top && y <= base && Math.abs(x - cx) <= radius * (y - top) / (base - top);

/** Each layer is a cut-paper stencil, drawn from back to front. */
/** @type {{id: string, title: string, months?: number[], pieces: [string, string, number, [number, (x: number, y: number) => boolean][], [number, number, string]][]}[]} */
const SHELVES = [
  { id: 'nature', title: 'Nature', pieces: [
    ['mountain', 'Morning in the mountains', BLUE, [[GOLD, oval(.73,.23,.12,.12)], [INK, peak(.36,.12,.72,.45)], [SNOW, peak(.36,.12,.35,.17)], [MOSS, peak(.75,.35,.85,.48)], [PINE, rect(0,.79,1,.21)]], [.69,.21,'spark']],
    ['pond', 'Water lily pond', BLUE, [[INK, rect(0,.12,1,.1)], [INK, rect(0,.72,1,.1)], [MOSS, oval(.29,.68,.24,.11)], [PINE, oval(.71,.52,.25,.16)], [CLAY, peak(.7,.27,.56,.19)], [PAPER, peak(.7,.34,.54,.1)]], [.32,.67,'rings']],
    ['sunflowers', 'Three sunflowers', PAPER, [[MOSS, rect(.47,.42,.07,.58)], [MOSS, oval(.36,.72,.14,.06)], [PINE, rect(.17,.45,.06,.53)], [PINE, rect(.77,.45,.06,.53)], [GOLD, oval(.5,.31,.22,.22)], [GOLD, oval(.2,.47,.15,.15)], [GOLD, oval(.8,.46,.14,.14)], [WOOD, oval(.5,.31,.075,.075)]], [.5,.32,'rings']],
  ] },
  { id: 'rooms', title: 'Rooms', pieces: [
    ['window', 'Kitchen window', CLAY, [[WOOD, rect(0,.72,1,.28)], [PAPER, rect(.14,.11,.54,.52)], [BLUE, rect(.2,.17,.42,.4)], [PAPER, rect(.39,.14,.055,.45)], [PAPER, rect(.19,.33,.44,.05)], [GOLD, oval(.73,.76,.15,.12)], [MOSS, oval(.73,.63,.075,.075)]], [.53,.25,'spark']],
    ['chair', 'The reading chair', PAPER, [[WOOD, rect(0,.83,1,.17)], [GOLD, oval(.67,.88,.29,.08)], [INK, rect(.14,.24,.05,.6)], [GOLD, peak(.166,.11,.34,.14)], [BLUE, oval(.67,.49,.22,.29)], [BLUE, rect(.37,.55,.53,.23)], [INK, rect(.43,.74,.06,.14)], [INK, rect(.79,.74,.06,.14)], [LILAC, rect(.6,.5,.13,.15)]], [.67,.57,'spark']],
    ['vase', 'Vase on a shelf', LILAC, [[WOOD, rect(0,.82,1,.18)], [MOSS, rect(.46,.31,.06,.3)], [MOSS, oval(.37,.44,.14,.07)], [GOLD, oval(.49,.23,.14,.14)], [CLAY, oval(.49,.23,.05,.06)], [INK, oval(.51,.68,.19,.16)], [BLUE, rect(.42,.48,.19,.16)]], [.53,.68,'rings']],
  ] },
  { id: 'animals', title: 'Animals', pieces: [
    ['fox', 'Fox in the fern', PINE, [[MOSS, rect(0,.76,1,.24)], [CLAY, oval(.58,.64,.32,.2)], [GOLD, oval(.79,.55,.14,.12)], [RED, peak(.24,.17,.53,.145)], [RED, peak(.44,.17,.53,.145)], [CLAY, oval(.35,.51,.25,.18)], [PAPER, oval(.35,.59,.17,.09)], [INK, oval(.35,.62,.048,.045)]], [.29,.49,'eye']],
    ['owl', 'Owl at twilight', LILAC, [[PAPER, oval(.75,.24,.14,.14)], [WOOD, rect(0,.79,1,.1)], [INK, oval(.47,.52,.28,.34)], [BLUE, oval(.48,.61,.19,.2)], [PAPER, oval(.37,.45,.1,.105)], [PAPER, oval(.56,.45,.1,.105)], [GOLD, peak(.466,.46,.62,.07)]], [.37,.43,'eye']],
    ['whale', 'Little blue whale', BLUE, [[PAPER, oval(.64,.19,.1,.04)], [PINE, oval(.47,.65,.34,.21)], [PINE, peak(.78,.41,.68,.18)], [INK, oval(.49,.73,.24,.105)], [SNOW, rect(0,.24,.18,.06)], [SNOW, rect(.76,.86,.24,.06)]], [.27,.61,'eye']],
  ] },
  { id: 'winter', title: 'Winter holidays', months: [11, 12, 1], pieces: [
    ['winter-tree', 'Ribbon tree', INK, [[SNOW, rect(0,.82,1,.18)], [WOOD, rect(.46,.72,.08,.14)], [PINE, peak(.5,.12,.79,.31)], [MOSS, peak(.5,.17,.55,.22)], [GOLD, oval(.48,.2,.065,.065)], [RED, oval(.39,.61,.07,.055)], [RED, oval(.57,.46,.065,.055)]], [.63,.67,'spark']],
    ['winter-lantern', 'Snow lantern', BLUE, [[SNOW, rect(0,.79,1,.21)], [INK, oval(.5,.34,.2,.1)], [WOOD, rect(.31,.36,.38,.44)], [GOLD, rect(.37,.42,.26,.32)], [CLAY, oval(.5,.62,.07,.1)]], [.52,.57,'spark']],
    ['winter-mittens', 'Mittens on the line', SNOW, [[BLUE, rect(0,.23,1,.06)], [RED, oval(.32,.51,.15,.23)], [RED, oval(.18,.49,.075,.11)], [PINE, oval(.69,.53,.15,.23)], [PINE, oval(.82,.51,.075,.11)], [GOLD, rect(.21,.64,.21,.09)], [GOLD, rect(.58,.66,.21,.09)]], [.65,.52,'spark']],
  ] },
  { id: 'harvest', title: 'Harvest holidays', months: [9, 10], pieces: [
    ['harvest-pumpkin', 'Pumpkin on the porch', LILAC, [[WOOD, rect(0,.77,1,.23)], [MOSS, rect(.49,.29,.09,.17)], [RED, oval(.5,.63,.34,.22)], [CLAY, oval(.5,.63,.22,.22)], [GOLD, oval(.5,.63,.105,.22)]], [.47,.64,'eye']],
    ['harvest-leaf', 'Last leaf of autumn', PAPER, [[RED, peak(.49,.14,.81,.37)], [CLAY, oval(.48,.55,.23,.2)], [GOLD, oval(.64,.72,.2,.13)], [WOOD, rect(.46,.49,.06,.44)], [MOSS, oval(.23,.8,.13,.07)]], [.36,.53,'rings']],
    ['harvest-pie', 'Pie for the table', WOOD, [[PAPER, oval(.5,.53,.46,.34)], [CLAY, oval(.5,.53,.33,.25)], [GOLD, oval(.5,.53,.27,.19)], [RED, rect(.34,.51,.32,.07)], [RED, rect(.47,.42,.06,.25)]], [.4,.46,'spark']],
  ] },
];

export function openShelves(now) {
  const month = new Date(now).getUTCMonth() + 1;
  return SHELVES.filter((shelf) => !shelf.months || shelf.months.includes(month));
}

export function artShelfTitle(id) { return SHELVES.find((shelf) => shelf.id === id)?.title; }
export function galleryTitles() { return SHELVES.flatMap((shelf) => [shelf.title, ...shelf.pieces.map((piece) => piece[1])]); }
export function galleryColorNames() { return Object.values(COLOR_NAMES); }

export function galleryPieces(shelfId) {
  const shelf = SHELVES.find((entry) => entry.id === shelfId);
  return (shelf?.pieces ?? []).map(([id, title]) => ({ id, title }));
}

function paper(id, title, subject, base, layers, detail, size, theme) {
  const colors = new Map();
  const targets = Array.from({ length: size * size }, (_, i) => {
    const x = (i % size + .5) / size, y = (Math.floor(i / size) + .5) / size;
    let hex = base;
    for (const [ink, stencil] of layers) if (stencil(x, y)) hex = ink;
    if (!colors.has(hex)) colors.set(hex, colors.size);
    return colors.get(hex);
  });
  const [dx, dy, motif] = detail;
  const tier = size > 12 ? 3 : 2;
  return {
    v: CONTENT_VERSION, id, title, subject, seed: id, w: size, h: size, targets,
    colors: [...colors.keys()], colorNames: [...colors.keys()].map((hex) => COLOR_NAMES[hex]),
    paletteSize: colors.size, theme, tier, tierLabel: tierSpec(tier).label, genId: 'studio',
    par: { moves: targets.length, timeMs: targets.length * tierSpec(tier).timePerCellMs },
    mechanics: { hints: true, undo: true, moveLimit: null, timeTargetMs: null },
    details: { [Math.floor(dy * size) * size + Math.floor(dx * size)]: motif },
  };
}

/** A calendar illustration gets its own original layout on each UTC date. */
export function pictureOfDay(now) {
  const date = new Date(now).toISOString().slice(0, 10);
  const id = `picture-${date}`;
  const rng = rngFromSeed(id);
  const sky = [BLUE, LILAC, INK][rng.int(0, 2)];
  const sunX = .18 + rng() * .64, sunY = .17 + rng() * .16;
  const duneX = .2 + rng() * .5, duneY = .56 + rng() * .08;
  const layers = [[GOLD, oval(sunX, sunY, .085 + rng() * .05, .115)], [CLAY, peak(duneX, duneY - .3, .83, .58)],
    [PINE, oval(.7 - rng() * .4, .95, .65, .29)], [MOSS, oval(.31 + rng() * .4, 1, .58, .2)]];
  for (let i = 0; i < 5; i++) {
    const x = (i + .2 + rng() * .6) / 5, y = .76 + rng() * .17;
    layers.push([PAPER, peak(x, y - .06, y + .09, .039)]);
  }
  return paper(id, 'Picture of the day', 'calendar', sky, layers, [sunX, sunY, 'spark'], 16, 'meadow');
}

export function galleryLevel(id) {
  if (/^picture-\d{4}-\d{2}-\d{2}$/.test(id)) {
    const day = Date.parse(`${id.slice(8)}T12:00:00Z`);
    if (Number.isFinite(day)) return pictureOfDay(day);
  }
  for (const shelf of SHELVES) {
    const piece = shelf.pieces.find((entry) => entry[0] === id);
    if (!piece) continue;
    const [, title, base, layers, detail] = piece;
    const theme = { nature: 'meadow', rooms: 'daybreak', animals: 'harbor', winter: 'dusk', harvest: 'ember' }[shelf.id];
    return paper(id, title, shelf.id, base, layers, detail, 12, theme);
  }
  return null;
}
