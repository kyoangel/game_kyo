import Phaser from 'phaser';
import type { ChapterDef } from './chapters.ts';
import { getArmorSpec, getShieldSpec, getWeaponSpec, type ArmorHelm, type ArmorId, type ShieldId, type WeaponId, type WeaponShape } from './gear.ts';
import type { HeroCharacter } from './meta.ts';

type Palette = Record<string, string>;

function drawPixelTexture(scene: Phaser.Scene, key: string, grid: readonly string[], palette: Palette, scale = 4): void {
  if (scene.textures.exists(key)) return;
  const rows = grid.length;
  const cols = grid[0].length;
  const tex = scene.textures.createCanvas(key, cols * scale, rows * scale);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < rows; y++) {
    const row = grid[y];
    for (let x = 0; x < cols; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  tex.refresh();
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
}

const HERO_PALETTE: Palette = {
  K: '#120d1d', // outline
  H: '#ffd94a', // golden hair / crown
  h: '#d99a1e', // hair shade
  S: '#ffcca8', // skin
  B: '#2563eb', // tunic blue
  b: '#1d4ed8', // tunic dark
  R: '#ef4444', // red cape
  r: '#b91c1c', // cape dark
  W: '#f8fafc', // sword blade
  G: '#94a3b8', // sword edge
  Y: '#facc15', // hilt gold
  D: '#5c3a21', // boots
};

const HERO_0 = [
  '.....KKKKK......',
  '....KHHHHHK.....',
  '...KHHHHHHhK....',
  '...KSSKSSKSK..KW',
  '...KSSSSSSSK.KWG',
  '..KRKBBBBBK.KWG.',
  '.KRRKBBYBBKKWG..',
  '.KRrKBBBBBYK....',
  '.KrrKbbbbbK.....',
  '..KKKbb.bbK.....',
  '....KDD.DDK.....',
  '....KKK.KKK.....',
];

const HERO_1 = [
  '................',
  '.....KKKKK......',
  '....KHHHHHK...KW',
  '...KHHHHHHhK.KWG',
  '...KSSKSSKSKKWG.',
  '...KSSSSSSSKWG..',
  '.KRRKBBBBBYK....',
  'KRRrKBBYBBK.....',
  '.KrrKbbbbbK.....',
  '..KKKbb..bbK....',
  '...KDDK..KDDK...',
  '...KKK....KKK...',
];

const SLIME_PALETTE: Palette = {
  K: '#0f291e',
  G: '#22c55e',
  L: '#86efac',
  D: '#15803d',
  W: '#ffffff',
};

const SLIME_0 = [
  '................',
  '.....KKKKKK.....',
  '...KKGGGGGGKK...',
  '..KGGLLGGGGGGK..',
  '.KGGLWGGGGGGGGK.',
  '.KGGGGKGGGKGGGK.',
  'KGGGGGKGGGKGGGGK',
  'KGGGGGGGGGGGGGGK',
  'KGDDDDDDDDDDDDGK',
  '.KKKKKKKKKKKKKK.',
];

const SLIME_1 = [
  '................',
  '................',
  '....KKKKKKKK....',
  '..KKGGGGGGGGKK..',
  '.KGGLLGGGGGGGGK.',
  'KGGLWGGKGGGKGGGK',
  'KGGGGGGKGGGKGGGK',
  'KGDDDDDDDDDDDDGK',
  'KKKKKKKKKKKKKKKK',
  '................',
];

const GOBLIN_PALETTE: Palette = {
  K: '#141118',
  G: '#4ade80',
  g: '#16a34a',
  R: '#ef4444',
  L: '#92400e',
  l: '#78350f',
  W: '#cbd5e1',
  B: '#713f12',
};

const GOBLIN_0 = [
  '....KKKKKK...KW.',
  'K..KGGGGGGK..KWW',
  'KKKGGGRGGRGK..KB',
  '.KKGggggggGK..KB',
  '...KLLLLLLK..KB.',
  '..KGLlLLlLGKKB..',
  '..K.KLLLLK.KB...',
  '....KllllK......',
  '...Kgg..ggK.....',
  '...KKK..KKK.....',
];

const GOBLIN_1 = [
  '.............KW.',
  '....KKKKKK...KWW',
  'K..KGGGGGGK..KB.',
  'KKKGGGRGGRGKKB..',
  '.KKGggggggGKB...',
  '..KGLLLLLLKK....',
  '..K.KLlLLK......',
  '...KllllllK.....',
  '..KggK..KggK....',
  '..KKK....KKK....',
];

const SKELETON_PALETTE: Palette = {
  K: '#0e0b16',
  W: '#f1f5f9',
  G: '#94a3b8',
  R: '#f43f5e',
  C: '#991b1b',
  S: '#e2e8f0',
  B: '#334155',
};

const SKELETON_0 = [
  '....KKKKKK....KS',
  '...KWWWWWWK..KSG',
  '...KWRWWRWK.KSG.',
  '...KWWKKWWKKSG..',
  '..KCKBBBBBKGG...',
  '.KCCKBWWWBK.....',
  '.KCCKBBBBBK.....',
  '..KKKGG.GGK.....',
  '....KWW.WWK.....',
  '....KKK.KKK.....',
];

const SKELETON_1 = [
  '..............KS',
  '....KKKKKK...KSG',
  '...KWWWWWWK.KSG.',
  '...KWRWWRWKKSG..',
  '...KWWKKWWKGG...',
  '.KCCKBBBBBK.....',
  'KCCCKBWWWBK.....',
  '..KKKGG..GGK....',
  '...KWWK..KWWK...',
  '...KKK....KKK...',
];

const DEMON_PALETTE: Palette = {
  K: '#09050f',
  P: '#7e22ce', // purple armor
  p: '#4c1d95', // dark purple
  R: '#ef4444', // crimson glow
  O: '#fb923c', // flame orange
  Y: '#facc15', // crown / fire core
  H: '#e2e8f0', // horns
  C: '#991b1b', // cape
  S: '#1e1b4b', // body dark
};

const DEMON_0 = [
  '.KK..........KK..KO',
  'KHHK..KKKK..KHHKKOY',
  '.KHHKKYYYYKKHHKKOYR',
  '..KKKPPPPPPKKKKOYR.',
  '...KPPRKKRPPKKOYR..',
  '..KCKPPPPPPPKOYR...',
  '.KCCKPPYYPPPKYR....',
  'KCCCKpPPPPpPKK.....',
  'KCCCKpSSSSpPK......',
  '.KCCKPPPPPPPK......',
  '..KKKpp..ppK.......',
  '...KPPK..KPPK......',
  '...KKK....KKK......',
];

const DEMON_1 = [
  '.................KO',
  '.KK..........KK.KOY',
  'KHHK..KKKK..KHHKOYR',
  '.KHHKKYYYYKKHHKOYR.',
  '..KKKPPRRPPKKKKYR..',
  '.KCCKPPPPPPPKKK....',
  'KCCCKPPYYPPPK......',
  'KCCCKpPPPPpPK......',
  '.KCCKpSSSSpPK......',
  '..KKKpp..ppK.......',
  '..KPPK....KPPK.....',
  '..KKK......KKK.....',
  '................... ',
].map((r) => r.trimEnd().padEnd(19, '.'));

const VILLAGE_PALETTE: Palette = {
  K: '#1c1218',
  R: '#dc2626',
  r: '#991b1b',
  W: '#fef3c7',
  w: '#d6bfa0',
  Y: '#fde047',
  D: '#78350f',
  G: '#22c55e',
};

const VILLAGE_GRID = [
  '.......KK.......',
  '.....KKRRKK.....',
  '...KKRRRRRRKK...',
  '.KKRRrRRRRrRRKK.',
  'KRRRRRRRRRRRRRRK',
  'KKKKKKKKKKKKKKKK',
  '.KWWWWWWWWWWWWK.',
  '.KWWYYWDDWYYWWK.',
  '.KWWYYWDDWYYWWK.',
  '.KwwwwWDDWwwwwK.',
  'GGKKKKKKKKKKKKGG',
];

const CASTLE_PALETTE: Palette = {
  K: '#090612',
  S: '#312e81',
  s: '#1e1b4b',
  L: '#6366f1',
  R: '#ef4444',
  O: '#f97316',
  Y: '#facc15',
};

const CASTLE_GRID = [
  'KK.KK......KK.KK',
  'KSSSK..KK..KSSSK',
  'KSLSK.KRRK.KSLSK',
  'KSSSKKKSSKKKSSSK',
  'KsSSsSSSSSSsSSsK',
  'KSSSLSSSSSSLSSSK',
  'KSSSSKKRRKKSSSSK',
  'KsSSKROYYORKSSsK',
  'KSSSKROYYORKSSSK',
  'KSSSKRRRRRRKSSSK',
  'KKKKKKKKKKKKKKKK',
];

const TREE_PALETTE_GREEN: Palette = {
  K: '#0c1f14',
  G: '#16a34a',
  L: '#4ade80',
  D: '#14532d',
  T: '#78350f',
};

const TREE_PALETTE_DARK: Palette = {
  K: '#0a0f18',
  G: '#0f766e',
  L: '#2dd4bf',
  D: '#134e4a',
  T: '#451a03',
};

const TREE_GRID = [
  '....KKKK....',
  '..KKLLLLKK..',
  '.KLLGGGGGGK.',
  'KLGGGGGGGGDK',
  'KGGGGGGDDDDK',
  '.KDDDDDDDDK.',
  '..KKKTTKKK..',
  '....KTTK....',
  '....KKKK....',
];

const ROCK_PALETTE: Palette = {
  K: '#18181b',
  G: '#52525b',
  L: '#a1a1aa',
  D: '#27272a',
  R: '#ef4444',
};

const ROCK_GRID = [
  '....KKKK....',
  '..KKLLLLKK..',
  '.KLGGGGGGGK.',
  'KGGGRRGGGGDK',
  'KGGDDDDDDDDK',
  'KKKKKKKKKKKK',
];

const CRYSTAL_PALETTE: Palette = {
  K: '#1e1b4b',
  C: '#38bdf8',
  L: '#bae6fd',
  D: '#0284c7',
  W: '#ffffff',
};

const CRYSTAL_GRID = [
  '...KK...',
  '..KLLK..',
  '.KLWCCK.',
  'KLCCCCDK',
  'KCCCCDDK',
  '.KCCDDK.',
  '..KDDK..',
  '...KK...',
];

const COIN_PALETTE: Palette = {
  K: '#422006',
  Y: '#facc15',
  L: '#fef08a',
  D: '#ca8a04',
};

const COIN_GRID = [
  '..KKKK..',
  '.KLYYYK.',
  'KLYDYYDK',
  'KLYDYYDK',
  '.KYYDDK.',
  '..KKKK..',
];

const FROST_LICH_PALETTE: Palette = {
  K: '#061224',
  I: '#bae6fd', // bright ice
  C: '#38bdf8', // cyan crystal
  B: '#0284c7', // deep blue
  D: '#0f172a', // dark robe
  W: '#ffffff', // skull / highlight
  E: '#22d3ee', // glowing eyes
};

const FROST_LICH_0 = [
  '....K.K...K.K....KI',
  '...KICK.K.KICK..KIC',
  '...KIIKKIKKIIK.KICE',
  '....KKWWWWWKK..KIB.',
  '....KWEKWKEWK.KIB..',
  '...KCKWWWWWKCKIB...',
  '..KCCKBBBBBKCCK....',
  '.KCCKBBIIIBBKCK....',
  '.KBCKDDDDDDDKBK....',
  '..KKKDDCCDDDK......',
  '...KDDD..DDDK......',
  '...KBBK..KBBK......',
  '...KKK....KKK......',
];

const FROST_LICH_1 = [
  '.................KI',
  '....K.K...K.K...KIC',
  '...KICK.K.KICK.KICE',
  '...KIIKKIKKIIK.KIB.',
  '....KKWWWWWKK.KIB..',
  '...KCKWEKWEWKCKB...',
  '..KCCKBBBBBKCCK....',
  '.KCCKBBIIIBBKCK....',
  '..KCKDDDDDDDKBK....',
  '...KKDDCCDDDK......',
  '..KDDDK..KDDDK.....',
  '..KBBK....KBBK.....',
  '..KKK......KKK.....',
];

const INFERNO_TITAN_PALETTE: Palette = {
  K: '#0f0505',
  O: '#f97316', // magma orange
  Y: '#fde047', // molten yellow
  R: '#dc2626', // fire red
  D: '#292524', // volcanic rock
  S: '#57534e', // stone shade
  W: '#fef9c3', // white hot
};

const INFERNO_TITAN_0 = [
  'KK..........KK...KY',
  'KOYK..KKKK..KOYKKYO',
  '.KOYKDDDDDDKOYKKYOR',
  '..KKDDYKKYDDKKKYOR.',
  '..KDDDRKKRDDDKYOR..',
  '.KDDKDDWWDDKDDKR...',
  'KDDKDOOYYOODKDDK...',
  'KSDKDRROORRDKDSK...',
  '.KKKDDDDDDDDKKK....',
  '...KDDDOODDDK......',
  '...KDDK..KDDK......',
  '..KRRK....KRRK.....',
  '..KKK......KKK.....',
];

const INFERNO_TITAN_1 = [
  '.................KY',
  'KK..........KK..KYO',
  'KOYK..KKKK..KOYKYOR',
  '.KOYKDDDDDDKOYKYOR.',
  '..KKDDYKKYDDKKKRR..',
  '.KDDKDDWWDDKDDK....',
  'KDDKDOOYYOODKDDK...',
  'KSDKDRROORRDKDSK...',
  '..KKDDDDDDDDKK.....',
  '...KDDDOODDDK......',
  '..KDDK....KDDK.....',
  '..KRRK....KRRK.....',
  '..KKK......KKK.....',
];

const TREE_SNOW_PALETTE: Palette = {
  K: '#0c1a2e',
  G: '#0284c7',
  L: '#e0f2fe',
  D: '#1e3a8a',
  T: '#57534e',
};

const ICE_CRYSTAL_PALETTE: Palette = {
  K: '#082f49',
  L: '#e0f2fe',
  C: '#38bdf8',
  D: '#0284c7',
  W: '#ffffff',
};

const ICE_CRYSTAL_GRID = [
  '.....KK.....',
  '....KWLK....',
  '...KWLCCK...',
  '..KLLCCCCK..',
  '.KLCCWCCDDK.',
  'KLCCCCCCDDDK',
  'KCCDDDDDDDDK',
  '.KKKKKKKKKK.',
];

const MAGMA_PILLAR_PALETTE: Palette = {
  K: '#1c0a0a',
  D: '#44403c',
  S: '#292524',
  O: '#f97316',
  Y: '#fde047',
};

const MAGMA_PILLAR_GRID = [
  '..KKKKKKKK..',
  '.KDDDOODDDK.',
  '.KDSOYYOSDK.',
  '.KDDOOODDDK.',
  '.KDSDDDDOSK.',
  '.KDDDOOYDDK.',
  'KDDDDDDDDDDK',
  'KKKKKKKKKKKK',
];

// Unified 26x21 16-bit chibi sprite grids for all 3 playable heroes (rendered at scale=3 on 26x22 canvas = 78x66 px, oy=1 reserves top row for crowns/halo).
const HERO_26_FRAMES: readonly [readonly string[], readonly string[]] = [
  [
    '........KKKKKK............',
    '......KKFFFFFFKK..........',
    '.....KFFFFFFFFFFK.........',
    '....KFFfFFFFFFfFFK........',
    '....KFFCCCCCCCCFFK........',
    '....KffFFSSFFSSfFK........',
    '....KffSSESSESSfFK........',
    '....KffSSESSESSfFK........',
    '....KKKSSSSSSSSKK.........',
    '...KRRRKBBBBBBKK..........',
    '..KRRRBKBBCCBBKBK.........',
    '..KRRRSKBBBBBBKSK.........',
    '..KRRrrKYYYYYYKK..........',
    '...KrrrKBBBBBBK...........',
    '....KKKKbbbbbbK...........',
    '........KDKKDK............',
    '........KDKKDK............',
    '........KPKKPK............',
    '........KDKKDK............',
    '........KKKKKK............',
    '..........................',
  ],
  [
    '..........................',
    '........KKKKKK............',
    '......KKFFFFFFKK..........',
    '.....KFFFFFFFFFFK.........',
    '....KFFfFFFFFFfFFK........',
    '....KFFCCCCCCCCFFK........',
    '....KffFFSSFFSSfFK........',
    '....KffSSESSESSfFK........',
    '....KffSSESSESSfFK........',
    '....KKKSSSSSSSSKK.........',
    '...KRRBKBBBBBBKBK.........',
    '..KRRRSKBBCCBBKSK.........',
    '..KRRrrKYYYYYYKK..........',
    '...KrrrKBBBBBBK...........',
    '....KKKKbbbbbbK...........',
    '.......KDK..KDK...........',
    '.......KPK..KPK...........',
    '.......KDK..KDK...........',
    '.......KKK..KKK...........',
    '..........................',
    '..........................',
  ],
];

const HERO_26_NOCAPE_FRAMES: readonly [readonly string[], readonly string[]] = [
  [
    '........KKKKKK............',
    '......KKFFFFFFKK..........',
    '.....KFFFFFFFFFFK.........',
    '....KFFfFFFFFFfFFK........',
    '....KFFCCCCCCCCFFK........',
    '....KffFFSSFFSSfFK........',
    '....KffSSESSESSfFK........',
    '....KffSSESSESSfFK........',
    '.....KKSSSSSSSSKK.........',
    '......KKBBBBBBKK..........',
    '.....KBKBBCCBBKBK.........',
    '.....KSKBBBBBBKSK.........',
    '......KKYYYYYYKK..........',
    '.......KBBBBBBK...........',
    '.......KbbbbbbK...........',
    '........KDKKDK............',
    '........KDKKDK............',
    '........KPKKPK............',
    '........KDKKDK............',
    '........KKKKKK............',
    '..........................',
  ],
  [
    '..........................',
    '........KKKKKK............',
    '......KKFFFFFFKK..........',
    '.....KFFFFFFFFFFK.........',
    '....KFFfFFFFFFfFFK........',
    '....KFFCCCCCCCCFFK........',
    '....KffFFSSFFSSfFK........',
    '....KffSSESSESSfFK........',
    '....KffSSESSESSfFK........',
    '.....KKSSSSSSSSKK.........',
    '.....KBKBBBBBBKBK.........',
    '.....KSKBBCCBBKSK.........',
    '......KKYYYYYYKK..........',
    '.......KBBBBBBK...........',
    '.......KbbbbbbK...........',
    '.......KDK..KDK...........',
    '.......KPK..KPK...........',
    '.......KDK..KDK...........',
    '.......KKK..KKK...........',
    '..........................',
    '..........................',
  ],
];

const GODDESS_26_FRAMES: readonly [readonly string[], readonly string[]] = [
  [
    '........KKKKKK............',
    '......KKFFFFFFKK..........',
    '.....KFFFFFFFFFFK.........',
    '....KFFfFFFFFFfFFK........',
    '...KffFFFFFFFFFFfFK.......',
    '..KffFFFFfFFfFFFFFK.......',
    '..KffFFFFSSFFSSfFFK.......',
    '.KfffFfSSESSESSfFK........',
    '.KffFFfSSESSESSfFK........',
    '.KffFFfPRSSSSRPfK.........',
    'KfffFfKKKBBBBKKK..........',
    'KffFFfKKBWCCWBKKK.........',
    'KffFffSKBBYYBBKSK.........',
    '.KffFKKKYYYYYYK...........',
    '.KffK..KBBBBBBK...........',
    '..KK..KBBbbbbBBK..........',
    '......KBBBBBBBBK..........',
    '......KbbbbbbbbK..........',
    '.......KKK.KKK............',
    '.......KDK.KDK............',
    '........K...K.............',
  ],
  [
    '..........................',
    '........KKKKKK............',
    '......KKFFFFFFKK..........',
    '.....KFFFFFFFFFFK.........',
    '....KFFfFFFFFFfFFK........',
    '...KffFFFFFFFFFFfFK.......',
    '..KffFFFFfFFfFFFFFK.......',
    '..KffFFFFSSFFSSfFFK.......',
    '.KfffFfSSESSESSfFK........',
    'KfffFFfSSESSESSfFK........',
    'KffFFffPRSSSSRPfK.........',
    'KffFffKKBBBBBBKK..........',
    '.KffFKSKBWCCWBKSK.........',
    '.KffK..KBBYYBBKK..........',
    '..KK...KYYYYYYK...........',
    '.......KBBBBBBK...........',
    '......KBBbbbbBBK..........',
    '......KBBBBBBBBK..........',
    '......KKbbbbbbKK..........',
    '......KDK...KDK...........',
    '.......K.....K............',
  ],
];

const PRINCE_26_FRAMES: readonly [readonly string[], readonly string[]] = [
  [
    '........KKKKKK............',
    '......KKFFFFFFKK..........',
    '.....KFFFFFFFFFFK.........',
    '....KFFfFFFFFFfFFK........',
    '....KffFFffFFffFFK........',
    '....KffFFSSFFSSfFK........',
    '....KffSSESSESSfFK........',
    '....KffSSESSESSfFK........',
    '....KKKfSSSSSSfKK.........',
    '...KRREKBBBBBBKbK.........',
    '..KRRRBKBBRRBBKbK.........',
    '..KRRRSKBBRRBBKS..........',
    '..KRRrrKrrrrrrKK..........',
    '..KRRrrKBBBBBBK...........',
    '...KrrrKbbbbbbK...........',
    '....KKKKKDKKDK............',
    '........KDKKDK............',
    '........KDKKDK............',
    '........KDKKDK............',
    '........KKKKKK............',
    '..........................',
  ],
  [
    '..........................',
    '........KKKKKK............',
    '......KKFFFFFFKK..........',
    '.....KFFFFFFFFFFK.........',
    '....KFFfFFFFFFfFFK........',
    '....KffFFffFFffFFK........',
    '....KffFFSSFFSSfFK........',
    '....KffSSESSESSfFK........',
    '....KffSSESSESSfFK........',
    '....KKKfSSSSSSfKK.........',
    '...KRRRKBBBBBBKbK.........',
    '..KRRRSKBBRRBBKSK.........',
    '..KRRrrKrrrrrrKK..........',
    '...KrrrKBBBBBBK...........',
    '....KKKKbbbbbbK...........',
    '.......KDK..KDK...........',
    '.......KDK..KDK...........',
    '.......KDK..KDK...........',
    '.......KKK..KKK...........',
    '..........................',
    '..........................',
  ],
];

function drawHeroBodyAndGear(
  ctx: CanvasRenderingContext2D,
  frame: 0 | 1,
  helm: ArmorHelm,
  shape: WeaponShape,
  hasShield: boolean,
  pal: Palette,
  scale: number,
  character: HeroCharacter = 'hero',
): void {
  const oy = 1; // Reserve row 0 for crowns / horns
  const px = (x: number, y: number, color: string) => {
    if (!color || x < 0 || y < 0 || x >= 26 || y >= 22) return;
    ctx.fillStyle = color;
    ctx.fillRect(x * scale, y * scale, scale, scale);
  };
  const pxKey = (x: number, y: number, ch: string) => {
    const color = pal[ch];
    if (color) px(x, y, color);
  };
  const rectKey = (x: number, y: number, w: number, h: number, ch: string) => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) pxKey(x + dx, y + dy, ch);
  };

  const bob = frame === 1 ? 1 : 0;

  // 1. Unified 26x21 character base grid (Hero only wears cape with final Aegis armor!)
  const grid =
    character === 'goddess'
      ? GODDESS_26_FRAMES[frame]
      : character === 'prince'
        ? PRINCE_26_FRAMES[frame]
        : helm === 'kingCrown'
          ? HERO_26_FRAMES[frame]
          : HERO_26_NOCAPE_FRAMES[frame];

  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      pxKey(x, y + oy, ch);
    }
  }

  // 2. Optional armor headgear accents (Alucardo keeps his signature gothic look)
  if (character === 'hero') {
    const hy = oy + bob;
    switch (helm) {
      case 'hood':
        rectKey(6, hy + 1, 10, 2, 'H');
        rectKey(5, hy + 2, 2, 4, 'h');
        rectKey(15, hy + 2, 2, 4, 'h');
        break;
      case 'visor':
        rectKey(5, hy + 1, 12, 3, 'H');
        rectKey(6, hy + 4, 10, 1, 'h');
        rectKey(9, hy, 4, 1, 'R'); // knight plume
        break;
      case 'horns':
        rectKey(6, hy + 1, 10, 2, 'H');
        pxKey(4, hy, 'P'); pxKey(5, hy + 1, 'P');
        pxKey(17, hy, 'P'); pxKey(16, hy + 1, 'P');
        break;
      case 'crownIce':
        rectKey(6, hy + 1, 10, 1, 'H');
        pxKey(7, hy, 'H'); pxKey(10, hy, 'W'); pxKey(11, hy, 'W'); pxKey(14, hy, 'H');
        break;
      case 'shadow':
        rectKey(5, hy + 1, 12, 7, 'H');
        rectKey(7, hy + 5, 8, 3, 'K');
        px(9, hy + 6, '#ef4444'); px(9, hy + 7, '#ef4444');
        px(12, hy + 6, '#ef4444'); px(12, hy + 7, '#ef4444');
        break;
      case 'kingCrown':
        rectKey(6, hy + 1, 10, 2, 'H');
        pxKey(6, hy, 'H'); pxKey(10, hy, 'H'); pxKey(11, hy, 'H'); pxKey(15, hy, 'H');
        pxKey(10, hy + 1, 'R'); pxKey(11, hy + 1, 'R');
        break;
      case 'hair':
      default:
        break;
    }
  } else if (character === 'goddess') {
    const hy = oy + bob;
    switch (helm) {
      case 'hood':
        // Forest Ranger emerald ribbon bow perched on top of her hair
        px(8, hy, '#16a34a'); px(9, hy, '#4ade80'); px(10, hy, '#fef08a'); px(11, hy, '#fef08a'); px(12, hy, '#4ade80'); px(13, hy, '#16a34a');
        px(7, hy - 1, '#4ade80'); px(14, hy - 1, '#4ade80');
        break;
      case 'visor':
        // Silver Valkyrie wing-circlet with crimson crest gem
        px(7, hy, '#cbd5e1'); px(8, hy, '#f8fafc'); px(9, hy, '#cbd5e1');
        px(10, hy, '#ef4444'); px(11, hy, '#ef4444');
        px(12, hy, '#cbd5e1'); px(13, hy, '#f8fafc'); px(14, hy, '#cbd5e1');
        px(6, hy - 1, '#f8fafc'); px(7, hy - 1, '#cbd5e1');
        px(14, hy - 1, '#cbd5e1'); px(15, hy - 1, '#f8fafc');
        break;
      case 'horns':
        // Sleek golden-crimson dragon horns curving cleanly from her crown
        px(5, hy - 1, '#facc15'); px(6, hy, '#facc15'); px(7, hy, '#dc2626');
        px(16, hy - 1, '#facc15'); px(15, hy, '#facc15'); px(14, hy, '#dc2626');
        px(10, hy, '#dc2626'); px(11, hy, '#dc2626');
        break;
      case 'crownIce':
        // Sparkling ice-crystal tiara
        px(8, hy, '#38bdf8'); px(9, hy, '#e0f2fe'); px(10, hy, '#ffffff'); px(11, hy, '#ffffff'); px(12, hy, '#e0f2fe'); px(13, hy, '#38bdf8');
        px(10, hy - 1, '#bae6fd'); px(11, hy - 1, '#bae6fd');
        break;
      case 'shadow':
        // Gothic obsidian-violet crescent moon hairband
        px(7, hy, '#312e81'); px(8, hy, '#6d28d9'); px(9, hy, '#a855f7');
        px(10, hy, '#f43f5e'); px(11, hy, '#f43f5e');
        px(12, hy, '#a855f7'); px(13, hy, '#6d28d9'); px(14, hy, '#312e81');
        px(9, hy - 1, '#c084fc'); px(12, hy - 1, '#c084fc');
        break;
      case 'kingCrown':
        // Regal Golden Royal Crown with ruby centerpiece perched cleanly above her bangs
        px(7, hy, '#facc15'); px(8, hy, '#facc15'); px(9, hy, '#facc15');
        px(10, hy, '#f43f5e'); px(11, hy, '#f43f5e'); // royal ruby gem
        px(12, hy, '#facc15'); px(13, hy, '#facc15'); px(14, hy, '#facc15');
        px(7, hy - 1, '#fef08a'); px(10, hy - 1, '#fef08a'); px(11, hy - 1, '#fef08a'); px(14, hy - 1, '#fef08a');
        break;
      case 'hair':
      default:
        break;
    }
  }

  // 5. Distinct Weapon Silhouette anchored cleanly in right hand
  const hx = 16;
  const hy = (character === 'goddess' ? 11 : 10) + oy + bob;
  const blade = pal.wB;
  const edge = pal.wE;
  const hilt = pal.wH;
  const shaft = '#78350f';

  px(hx, hy, hilt);
  switch (shape) {
    case 'short':
      px(hx - 1, hy - 1, hilt);
      px(hx + 1, hy + 1, hilt);
      for (let i = 1; i <= 4; i++) {
        px(hx + i, hy - i, blade);
        px(hx + i + 1, hy - i, edge);
      }
      break;
    case 'long':
      px(hx - 1, hy - 1, hilt);
      px(hx + 1, hy + 1, hilt);
      for (let i = 1; i <= 5; i++) {
        px(hx + i, hy - i, blade);
        px(hx + i + 1, hy - i, edge);
      }
      break;
    case 'greatsword':
      px(hx - 1, hy - 1, hilt);
      px(hx + 1, hy + 1, hilt);
      for (let i = 1; i <= 6; i++) {
        px(hx + i, hy - i, blade);
        px(hx + i + 1, hy - i, edge);
        px(hx + i, hy - i - 1, hilt);
      }
      break;
    case 'katana':
      px(hx, hy - 1, hilt);
      for (let i = 1; i <= 6; i++) {
        px(hx + i, hy - i, blade);
        if (i >= 3) px(hx + i + 1, hy - i, edge);
      }
      px(hx + 7, hy - 6, '#ffffff');
      break;
    case 'axe':
      for (let i = 1; i <= 5; i++) px(hx + i, hy - i, shaft);
      for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) px(hx + 3 + dx, hy - 7 + dy, blade);
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 3; dx++) px(hx + 5 + dx, hy - 5 + dy, edge);
      px(hx + 7, hy - 6, blade);
      break;
    case 'scythe':
      for (let i = 0; i <= 7; i++) px(hx + 1, hy - i, shaft);
      px(hx + 2, hy - 7, blade);
      px(hx + 3, hy - 7, blade);
      px(hx + 4, hy - 7, blade);
      px(hx + 5, hy - 6, blade);
      px(hx + 6, hy - 5, edge);
      px(hx + 5, hy - 4, edge);
      px(hx + 6, hy - 4, edge);
      break;
    case 'excalibur':
      px(hx - 1, hy - 1, '#38bdf8');
      px(hx + 1, hy + 1, '#38bdf8');
      for (let i = 1; i <= 6; i++) {
        px(hx + i, hy - i, blade);
        px(hx + i + 1, hy - i, edge);
      }
      px(hx + 6, hy - 7, '#ffffff');
      break;
  }

  // 6. Optional Off-Hand Shield anchored at left hand (sx=4, sy=10+oy+bob)
  if (hasShield) {
    const sx = 4;
    const sy = 10 + oy + bob;
    for (let dy = 0; dy < 5; dy++) {
      for (let dx = 0; dx < 4; dx++) {
        const border = dx === 0 || dx === 3 || dy === 0 || dy === 4;
        px(sx + dx, sy + dy, border ? '#120b24' : pal.Q);
      }
    }
    px(sx + 1, sy + 1, '#ffffff');
    px(sx + 2, sy + 2, pal.q);
    px(sx + 1, sy + 3, pal.q);
  }
}

export function ensureHeroAppearance(
  scene: Phaser.Scene,
  weaponId: WeaponId,
  armorId: ArmorId,
  shieldId: ShieldId | null = null,
  character: HeroCharacter = 'hero',
): [string, string] {
  const sTag = shieldId ?? 'none';
  const cTag = character === 'goddess' ? 'goddess-' : character === 'prince' ? 'prince-' : '';
  const k0 = `px-hero26-${cTag}${weaponId}-${armorId}-${sTag}-0`;
  const k1 = `px-hero26-${cTag}${weaponId}-${armorId}-${sTag}-1`;
  const w = getWeaponSpec(weaponId);
  const a = getArmorSpec(armorId);
  const s = getShieldSpec(shieldId);
  const isStarterGoddessDress = character === 'goddess' && armorId === 'tunic';
  const isRoyalGoddessDress = character === 'goddess' && armorId === 'aegis';
  const isPrince = character === 'prince';
  const isGoddess = character === 'goddess';

  const pal: Palette = {
    ...HERO_PALETTE,
    K: isPrince ? '#090710' : isGoddess ? '#140c29' : '#120b24',
    S: isPrince ? '#f5dcc4' : isGoddess ? '#ffe4cc' : '#ffcca8',
    F: isPrince ? '#e2e8f0' : isGoddess ? '#7dd3fc' : '#facc15',
    f: isPrince ? '#64748b' : isGoddess ? '#0284c7' : '#ca8a04',
    E: isPrince ? '#ef4444' : '#1d4ed8',
    C: isRoyalGoddessDress ? '#ef4444' : '#38bdf8',
    W: isRoyalGoddessDress ? '#fffbeb' : '#ffffff',
    P: isGoddess ? '#fda4af' : '#facc15',
    D: isPrince ? '#181425' : isGoddess ? '#92400e' : '#78350f',
    H: isPrince ? '#1e1b2e' : a.helmColor,
    h: a.helmShade,
    B: isPrince
      ? '#181425'
      : isRoyalGoddessDress
        ? '#fde047'
        : isStarterGoddessDress
          ? '#e0f2fe'
          : a.tunicColor,
    b: isPrince
      ? '#090710'
      : isRoyalGoddessDress
        ? '#d97706'
        : isStarterGoddessDress
          ? '#7dd3fc'
          : a.tunicDark,
    R: isPrince ? '#dc2626' : isGoddess ? '#fb7185' : a.capeColor,
    r: isPrince ? '#7f1d1d' : a.capeDark,
    Y: isRoyalGoddessDress ? '#ffffff' : isGoddess ? '#f59e0b' : '#fef08a',
    wB: w.bladeColor,
    wE: w.edgeColor,
    wH: w.hiltColor,
    Q: s?.mainColor ?? '#b45309',
    q: s?.rimColor ?? '#fde047',
  };
  for (const [key, frame] of [[k0, 0], [k1, 1]] as const) {
    if (scene.textures.exists(key)) continue;
    const tex = scene.textures.createCanvas(key, 26 * 3, 22 * 3);
    if (!tex) continue;
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    drawHeroBodyAndGear(ctx, frame, a.helm, w.shape, s !== null, pal, 3, character);
    tex.refresh();
    scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
  return [k0, k1];
}

const CYBER_MECH_PALETTE: Palette = {
  K: '#060913',
  S: '#64748b', // steel hull
  D: '#1e293b', // dark chassis
  C: '#22d3ee', // neon cyan visor
  M: '#e879f9', // magenta core
  W: '#f8fafc', // laser glow
};

const CYBER_MECH_0 = [
  '....KK....KK.....KW',
  '...KCCK..KCCK...KWC',
  '..KSSSKKKKSSSK.KWC.',
  '..KSDDDDDDDDSKKWC..',
  '..KSDCCCCCCDSKWC...',
  '..KSDDDDDDDDSKK....',
  '.KSSKDMMMMMDKSSK...',
  'KSSSKDDDDDDDKSSSK..',
  '.KKKSDDDDDDDSKKK...',
  '...KDDK..KDDK......',
  '..KSSSK..KSSSK.....',
  '..KKKK....KKKK.....',
  '................... ',
].map((r) => r.trimEnd().padEnd(19, '.'));

const CYBER_MECH_1 = [
  '.................KW',
  '....KK....KK....KWC',
  '...KCCK..KCCK..KWC.',
  '..KSSSKKKKSSSKKWC..',
  '..KSDCCCCCCDSKKC...',
  '.KSSKDDDDDDDKSSK...',
  'KSSSKDMMMMMDKSSSK..',
  '.KKKSDDDDDDDSKKK...',
  '...KSDDDDDDDSK.....',
  '..KDDK....KDDK.....',
  '..KSSK....KSSK.....',
  '..KKKK....KKKK.....',
  '................... ',
].map((r) => r.trimEnd().padEnd(19, '.'));

const VOID_SERAPH_PALETTE: Palette = {
  K: '#090514',
  Y: '#facc15', // golden halo / lance
  W: '#fef9c3', // radiant wing
  V: '#7c3aed', // void purple robe
  D: '#3b0764', // dark void
  R: '#f43f5e', // crimson eye
};

const VOID_SERAPH_0 = [
  '....KKYYYYKK.....KY',
  '..KKWWWWWWWWKK..KYW',
  '.KWWKKVVVVKKWWKKYW.',
  'KWWK.KVRKRVK.KWWKW.',
  'KWWK.KVVVVVK.KWWK..',
  '.KKK.KVVYVVK.KKK...',
  '....KVVVVVVVK......',
  '...KVVDDDDDVVK.....',
  '...KVVDDDDDVVK.....',
  '....KKVVVVVKK......',
  '.....KVV.VVK.......',
  '.....KKK.KKK.......',
  '................... ',
].map((r) => r.trimEnd().padEnd(19, '.'));

const VOID_SERAPH_1 = [
  '.................KY',
  '....KKYYYYKK....KYW',
  '.KKWWWWWWWWWWKKKYW.',
  'KWWKKKVVVVKKKWWKKW.',
  'KWWK.KVRKRVK.KWWK..',
  '.KK..KVVYVVK..KK...',
  '....KVVVVVVVK......',
  '...KVVDDDDDVVK.....',
  '....KVDDDDDVK......',
  '.....KVVVVVK.......',
  '....KVV...VVK......',
  '....KKK...KKK......',
  '................... ',
].map((r) => r.trimEnd().padEnd(19, '.'));

// ── Chapter-Themed Mob Palettes & Bespoke Cyber / Celestial Silhouettes ──

const FROST_SLIME_PALETTE: Palette = { K: '#0c2340', G: '#38bdf8', L: '#e0f2fe', D: '#0284c7', W: '#ffffff' };
const FROST_GOBLIN_PALETTE: Palette = { K: '#0f172a', G: '#bae6fd', g: '#7dd3fc', R: '#22d3ee', L: '#1e3a5f', l: '#0f2544', W: '#e0f2fe', B: '#38bdf8' };
const FROST_SKELETON_PALETTE: Palette = { K: '#0b1629', W: '#e0f2fe', G: '#7dd3fc', R: '#22d3ee', C: '#0284c7', S: '#bae6fd', B: '#1e3a8a' };

const INFERNO_SLIME_PALETTE: Palette = { K: '#260808', G: '#f97316', L: '#fef08a', D: '#b91c1c', W: '#ffffff' };
const INFERNO_GOBLIN_PALETTE: Palette = { K: '#1f0808', G: '#ef4444', g: '#b91c1c', R: '#facc15', L: '#44403c', l: '#292524', W: '#fb923c', B: '#7c2d12' };
const INFERNO_SKELETON_PALETTE: Palette = { K: '#180606', W: '#57534e', G: '#292524', R: '#facc15', C: '#dc2626', S: '#f97316', B: '#1c1917' };

const CYBER_DRONE_PALETTE: Palette = { K: '#090514', M: '#334155', L: '#94a3b8', C: '#22d3ee', W: '#ffffff', P: '#a21caf' };
const CYBER_DRONE_0 = [
  '................',
  '....KKKKKKKK....',
  '..KKLLMMMMLLKK..',
  '.KLMMCCCCCCMMLK.',
  '.KMMCWWCCWWCMMK.',
  '.KLMMCCCCCCMMLK.',
  '..KKMMMMMMMMKK..',
  '....KK.PP.KK....',
  '......PPPP......',
  '................',
];
const CYBER_DRONE_1 = [
  '....KKKKKKKK....',
  '..KKLLMMMMLLKK..',
  '.KLMMCCCCCCMMLK.',
  '.KMMCWWCCWWCMMK.',
  '.KLMMCCCCCCMMLK.',
  '..KKMMMMMMMMKK..',
  '....KK.CC.KK....',
  '.....PCCCCP.....',
  '................',
  '................',
];

const CYBER_BOT_PALETTE: Palette = { K: '#090514', M: '#1e1b4b', L: '#6366f1', P: '#f472b6', W: '#ffffff', C: '#22d3ee', D: '#0f172a' };
const CYBER_BOT_0 = [
  '....KKKKKKKK..KC',
  '...KLLMMMMLLK.KC',
  '...KMPPPPPPMKKC.',
  '...KMMLLLLMMKC..',
  '..KDKMMMMMMKK...',
  '.KDDKMCCCCMK....',
  '..KKKDDDDDDK....',
  '....KDD..DDK....',
  '...KLLK..KLLK...',
  '...KKK....KKK...',
];
const CYBER_BOT_1 = [
  '.............KC.',
  '....KKKKKKKK.KC.',
  '...KLLMMMMLLKKC.',
  '...KMPPPPPPMKC..',
  '...KMMLLLLMMK...',
  '..KDKMMMMMMK....',
  '.KDDKMCCCCMK....',
  '..KKKDDDDDDK....',
  '..KLLK....KLLK..',
  '..KKK......KKK..',
];

const CYBER_ENFORCER_PALETTE: Palette = { K: '#05030d', M: '#0f172a', L: '#38bdf8', C: '#22d3ee', P: '#c084fc', Y: '#facc15', W: '#ffffff' };
const CYBER_ENFORCER_0 = [
  '...KKKKKKKK..KWC',
  '..KLLMMMMLLKKWC.',
  '..KMCCKMMCCKWC..',
  '..KMMYYYYMMKK...',
  '.KPKMMMMMMMMK...',
  'KPPKMLCCCCLMK...',
  'KPPKMMMMMMMMK...',
  '.KKKMM....MMK...',
  '...KLL....LLK...',
  '...KKK....KKK...',
];
const CYBER_ENFORCER_1 = [
  '.............KWC',
  '...KKKKKKKK.KWC.',
  '..KLLMMMMLLKWC..',
  '..KMCCKMMCCKK...',
  '..KMMYYYYMMK....',
  '.KPKMMMMMMMMK...',
  'KPPKMLCCCCLMK...',
  '.KKKMM....MMK...',
  '..KLLK....KLLK..',
  '..KKK......KKK..',
];

const CELESTIAL_WISP_PALETTE: Palette = { K: '#1e1b4b', Y: '#facc15', W: '#fef9c3', P: '#c084fc', V: '#7c3aed' };
const CELESTIAL_WISP_0 = [
  '......KKKK......',
  '.....KYYYYK.....',
  '...KKYWWWWYKK...',
  '..KPPYWKKWYPPK..',
  '.KPVPYWWWWYPVPK.',
  '..KPPYYYYYYPPK..',
  '...KKPVVVVPKK...',
  '.....KKPPKK.....',
  '.......KK.......',
  '................',
];
const CELESTIAL_WISP_1 = [
  '................',
  '......KKKK......',
  '....KKYYYYKK....',
  '..KKPYWWWWYPKK..',
  '.KPVPYWKKWYPVPK.',
  '..KPPYWWWWYPPK..',
  '...KKPYYYYPKK...',
  '.....KVVVVK.....',
  '......KKKK......',
  '................',
];

const CELESTIAL_ACOLYTE_PALETTE: Palette = { K: '#1e1b4b', V: '#6d28d9', P: '#a855f7', Y: '#facc15', W: '#fef9c3', D: '#3b0764' };
const CELESTIAL_ACOLYTE_0 = [
  '....KKKKKKKK..KY',
  '...KVVVVVVVVK.KW',
  '...KVYYYYYYVKKY.',
  '...KVYKYKYYVKV..',
  '..KPVVVVVVVPK...',
  '.KPPVVDYYDVPPK..',
  '..KKVVDDDDVVKK..',
  '...KVVVVVVVVK...',
  '...KDDK..KDDK...',
  '...KKK....KKK...',
];
const CELESTIAL_ACOLYTE_1 = [
  '.............KY.',
  '....KKKKKKKK.KW.',
  '...KVVVVVVVVKKY.',
  '...KVYYYYYYVKV..',
  '...KVYKYKYYVK...',
  '..KPVVVVVVVPK...',
  '.KPPVVDYYDVPPK..',
  '..KKVVDDDDVVKK..',
  '..KDDK....KDDK..',
  '..KKK......KKK..',
];

const CELESTIAL_GUARD_PALETTE: Palette = { K: '#1e1b4b', W: '#f8fafc', Y: '#facc15', G: '#cbd5e1', P: '#7c3aed', V: '#c084fc', B: '#312e81' };
const CELESTIAL_GUARD_0 = [
  '....KKYYYYKK..KY',
  '...KWWWWWWWWK.KW',
  '...KWYWWWWYWKKY.',
  '...KWWYYYYWWKY..',
  '.KPKWWWWWWWWK...',
  'KPVKWWYYYYWWK...',
  'KPPKGGGGGGGGK...',
  '.KKKBB....BBK...',
  '...KYY....YYK...',
  '...KKK....KKK...',
];
const CELESTIAL_GUARD_1 = [
  '.............KY.',
  '....KKYYYYKK.KW.',
  '...KWWWWWWWWKKY.',
  '...KWYWWWWYWKY..',
  '...KWWYYYYWWK...',
  '.KPKWWWWWWWWK...',
  'KPVKWWYYYYWWK...',
  '.KKKGG....GGK...',
  '..KYYK....KYYK..',
  '..KKK......KKK..',
];

// Goddess A (Active Default): Celestial Sun Goddess — Golden wavy hair, white feathered wings, chrono staff
const GODDESS_A_PALETTE: Palette = {
  H: '#fde047', // halo bright gold
  G: '#facc15', // golden hair light
  g: '#d97706', // golden hair shade
  W: '#ffffff', // white wings / highlight
  P: '#e0f2fe', // soft ice wing shade
  S: '#ffe4cc', // soft peach skin
  R: '#fb7185', // rosy blush
  E: '#1d4ed8', // bright sapphire eyes
  C: '#38bdf8', // cyan chrono sash / gem
  B: '#e0f2fe', // angelic white-blue dress
  b: '#7dd3fc', // dress shadow
  Y: '#f59e0b', // gold trim / staff
};

const GODDESS_A_0 = [
  '........HHHHHHHH........',
  '.......H........H.......',
  '........GGGGGGGG........',
  '.......GGgGGGGgGG.......',
  '......GGSSSSSSSSGG......',
  '..WW..GSSSSSSSSSSG..WW..',
  '.WWPW.GSESSSSSSESG.WPWW.',
  'WWPPW.GSRSSSSSSRSG.WPPWW',
  'WPPPW.GGSSSSSSSSGG.WPPPW',
  '.WWPP..GGgBBBBgGG..PPWW.',
  '..WWP..GgBBCCBBgG..PWW..',
  '...W...GgBBBBBBgG.Y.W...',
  '.......GgBBBBBBgGYCY....',
  '......GGbBYYYYBbGGY.....',
  '......GgBBBBBBBBgGY.....',
  '.....GGbBBBBBBBBbGY.....',
  '.....GgbBBBBBBBBbgY.....',
  '.....G.bBBbBBbBBb.Y.....',
  '......bBBBBBBBBBBbY.....',
  '.....bBBBBbBBbBBBBb.....',
  '.....bBBBbbBBbbBBBb.....',
  '......bYYYYYYYYYYb......',
  '.......bbbbbbbbbb.......',
  '........................',
];

const GODDESS_A_1 = [
  '.......HHHHHHHHHH.......',
  '......H..........H......',
  '........GGGGGGGG........',
  '.......GGgGGGGgGG.......',
  '......GGSSSSSSSSGG......',
  '......GSSSSSSSSSSG......',
  '.WW...GSESSSSSSESG...WW.',
  'WWPW..GSRSSSSSSRSG..WPWW',
  'WPPPW.GGSSSSSSSSGG.WPPPW',
  'WPPPW..GGgBBBBgGG..WPPPW',
  '.WWPP..GgBBCCBBgG..PPWW.',
  '..WWP..GgBBBBBBgG.Y.PWW.',
  '...W...GgBBBBBBgGYCY.W..',
  '......GGbBYYYYBbGGY.....',
  '......GgBBBBBBBBgGY.....',
  '.....GGbBBBBBBBBbGY.....',
  '.....GgbBBBBBBBBbgY.....',
  '.....G.bBBbBBbBBb.Y.....',
  '......bBBBBBBBBBBbY.....',
  '.....bBBBBbBBbBBBBb.....',
  '.....bBBBbbBBbbBBBb.....',
  '......bYYYYYYYYYYb......',
  '.......bbbbbbbbbb.......',
  '........................',
];

// Goddess B (Reserved for future expansion): Astral Silver-Hair Time Goddess
const GODDESS_B_PALETTE: Palette = {
  H: '#7dd3fc',
  C: '#38bdf8',
  L: '#f1f5f9',
  l: '#94a3b8',
  W: '#ffffff',
  V: '#c084fc',
  v: '#7c3aed',
  S: '#ffe8d6',
  R: '#f472b6',
  E: '#0284c7',
  D: '#1e3a8a',
  d: '#172554',
  Y: '#fde047',
};

const GODDESS_B_0 = [
  '........HHHHHHHH........',
  '.......H...YY...H.......',
  '........LLLLLLLL........',
  '.......LLlLLLLlLL.......',
  '.CC...LLSSSSSSSSLL...CC.',
  'CVVC..LSSSSSSSSSSL..CVVC',
  'CVWVC.LSESSSSSSESL.CVWVC',
  'CVVVC.LSRSSSSSSRSL.CVVVC',
  '.CVVC.LLSSSSSSSSLL.CVVC.',
  '..vv..LLlDDDDDDlLL..vv..',
  '.vVVv.LlDDYWWYDDlL.vVVv.',
  '.vVVv.LlDDYYYYDDlL.vVVv.',
  '..vv..LlDDDDDDDDlL..vv..',
  '......LLdDDCCDDdLL......',
  '.....LLdDDDDDDDDdLL.....',
  '.....LldDDYDDYDDdlL.....',
  '.....Ll.dDDDDDDd.lL.....',
  '.....L..dDDDDDDd..L.....',
  '.......dDDDYDDDDd.......',
  '......dDDDDDDDDDDd......',
  '.....dDDYDDDDDDYDDd.....',
  '.....dCCCCCCCCCCCCd.....',
  '......dddddddddddd......',
  '........................',
];

const GODDESS_B_1 = [
  '.......HHHHHHHHHH.......',
  '......H....YY....H......',
  '........LLLLLLLL........',
  '.......LLlLLLLlLL.......',
  '......LLSSSSSSSSLL......',
  '.CC...LSSSSSSSSSSL...CC.',
  'CVVC..LSESSSSSSESL..CVVC',
  'CVWVC.LSRSSSSSSRSL.CVWVC',
  'CVVVC.LLSSSSSSSSLL.CVVVC',
  '.CVVC.LLlDDDDDDlLL.CVVC.',
  '..vv..LlDDYWWYDDlL..vv..',
  '.vVVv.LlDDYYYYDDlL.vVVv.',
  '..vv..LlDDDDDDDDlL..vv..',
  '......LLdDDCCDDdLL......',
  '.....LLdDDDDDDDDdLL.....',
  '.....LldDDYDDYDDdlL.....',
  '.....Ll.dDDDDDDd.lL.....',
  '.....L..dDDDDDDd..L.....',
  '.......dDDDYDDDDd.......',
  '......dDDDDDDDDDDd......',
  '.....dDDYDDDDDDYDDd.....',
  '.....dCCCCCCCCCCCCd.....',
  '......dddddddddddd......',
  '........................',
];

// Goddess C (Reserved for future expansion): Blossom Seraph Goddess
const GODDESS_C_PALETTE: Palette = {
  H: '#fef08a',
  Y: '#facc15',
  P: '#fda4af',
  p: '#e11d48',
  W: '#fffbeb',
  w: '#fde68a',
  S: '#ffe4cc',
  R: '#fb7185',
  E: '#9333ea',
  C: '#38bdf8',
  M: '#fbcfe8',
};

const GODDESS_C_0 = [
  '........HHHHHHHH........',
  '.......H..YYYY..H.......',
  '........PPPPPPPP........',
  '.......PPpPPPPpPP.......',
  '......PPSSSSSSSSPP......',
  '..WW..PSSSSSSSSSSP..WW..',
  '.WWwW.PSESSSSSSESP.WwWW.',
  '.WwwW.PSRSSSSSSRSP.WwwW.',
  '.WwwW.PPSSSSSSSSPP.WwwW.',
  '..WWw.PPpWWWWWWpPP.wWW..',
  '...WW.PpWWMMMMWWpP.WW...',
  '......PpWWYYYYWWpP......',
  '......PpWYCWWCYWpP......',
  '.....PPwWWYYYYWWwPP.....',
  '.....PpwWWWWWWWWwpP.....',
  '.....P.wWWWWWWWWw.P.....',
  '.......wWWMMMMWWw.......',
  '......wWWWWWWWWWWw......',
  '.....wWWWWWWWWWWWWw.....',
  '.....wWWWwWWWWwWWWw.....',
  '....wWWWWwWWWWwWWWWw....',
  '....wYYYYYYYYYYYYYYw....',
  '.....wwwwwwwwwwwwww.....',
  '........................',
];

const GODDESS_C_1 = [
  '.......HHHHHHHHHH.......',
  '......H...YYYY...H......',
  '........PPPPPPPP........',
  '.......PPpPPPPpPP.......',
  '......PPSSSSSSSSPP......',
  '......PSSSSSSSSSSP......',
  '..WW..PSESSSSSSESP..WW..',
  '.WWwW.PSRSSSSSSRSP.WwWW.',
  '.WwwW.PPSSSSSSSSPP.WwwW.',
  '.WwwW.PPpWWWWWWpPP.WwwW.',
  '..WWw.PpWWMMMMWWpP.wWW..',
  '...WW.PpWWYYYYWWpP.WW...',
  '......PpWYCWWCYWpP......',
  '.....PPwWWYYYYWWwPP.....',
  '.....PpwWWWWWWWWwpP.....',
  '.....P.wWWWWWWWWw.P.....',
  '.......wWWMMMMWWw.......',
  '......wWWWWWWWWWWw......',
  '.....wWWWWWWWWWWWWw.....',
  '.....wWWWwWWWWwWWWw.....',
  '....wWWWWwWWWWwWWWWw....',
  '....wYYYYYYYYYYYYYYw....',
  '.....wwwwwwwwwwwwww.....',
  '........................',
];

export type OverworldMobId = 'slime' | 'goblin' | 'skeleton';

export function mobTextureKey(chapterId: ChapterDef['id'], mobId: OverworldMobId, frame: number): string {
  const f = frame % 2;
  if (chapterId === 'chrono-quest') return `px-${mobId}-${f}`;
  return `px-${chapterId}-${mobId}-${f}`;
}

export function ensurePixelArt(scene: Phaser.Scene): void {
  drawPixelTexture(scene, 'px-hero-0', HERO_0, HERO_PALETTE, 4);
  drawPixelTexture(scene, 'px-hero-1', HERO_1, HERO_PALETTE, 4);
  // CH.1 Chrono Quest (Classic Fantasy)
  drawPixelTexture(scene, 'px-slime-0', SLIME_0, SLIME_PALETTE, 3);
  drawPixelTexture(scene, 'px-slime-1', SLIME_1, SLIME_PALETTE, 3);
  drawPixelTexture(scene, 'px-goblin-0', GOBLIN_0, GOBLIN_PALETTE, 4);
  drawPixelTexture(scene, 'px-goblin-1', GOBLIN_1, GOBLIN_PALETTE, 4);
  drawPixelTexture(scene, 'px-skeleton-0', SKELETON_0, SKELETON_PALETTE, 4);
  drawPixelTexture(scene, 'px-skeleton-1', SKELETON_1, SKELETON_PALETTE, 4);
  // CH.2 Frost Chronicle (Glacial)
  drawPixelTexture(scene, 'px-frost-chronicle-slime-0', SLIME_0, FROST_SLIME_PALETTE, 3);
  drawPixelTexture(scene, 'px-frost-chronicle-slime-1', SLIME_1, FROST_SLIME_PALETTE, 3);
  drawPixelTexture(scene, 'px-frost-chronicle-goblin-0', GOBLIN_0, FROST_GOBLIN_PALETTE, 4);
  drawPixelTexture(scene, 'px-frost-chronicle-goblin-1', GOBLIN_1, FROST_GOBLIN_PALETTE, 4);
  drawPixelTexture(scene, 'px-frost-chronicle-skeleton-0', SKELETON_0, FROST_SKELETON_PALETTE, 4);
  drawPixelTexture(scene, 'px-frost-chronicle-skeleton-1', SKELETON_1, FROST_SKELETON_PALETTE, 4);
  // CH.3 Inferno Saga (Volcanic)
  drawPixelTexture(scene, 'px-inferno-saga-slime-0', SLIME_0, INFERNO_SLIME_PALETTE, 3);
  drawPixelTexture(scene, 'px-inferno-saga-slime-1', SLIME_1, INFERNO_SLIME_PALETTE, 3);
  drawPixelTexture(scene, 'px-inferno-saga-goblin-0', GOBLIN_0, INFERNO_GOBLIN_PALETTE, 4);
  drawPixelTexture(scene, 'px-inferno-saga-goblin-1', GOBLIN_1, INFERNO_GOBLIN_PALETTE, 4);
  drawPixelTexture(scene, 'px-inferno-saga-skeleton-0', SKELETON_0, INFERNO_SKELETON_PALETTE, 4);
  drawPixelTexture(scene, 'px-inferno-saga-skeleton-1', SKELETON_1, INFERNO_SKELETON_PALETTE, 4);
  // CH.4 Cyber Neon (Bespoke Mechs & Drones)
  drawPixelTexture(scene, 'px-cyber-neon-slime-0', CYBER_DRONE_0, CYBER_DRONE_PALETTE, 3);
  drawPixelTexture(scene, 'px-cyber-neon-slime-1', CYBER_DRONE_1, CYBER_DRONE_PALETTE, 3);
  drawPixelTexture(scene, 'px-cyber-neon-goblin-0', CYBER_BOT_0, CYBER_BOT_PALETTE, 4);
  drawPixelTexture(scene, 'px-cyber-neon-goblin-1', CYBER_BOT_1, CYBER_BOT_PALETTE, 4);
  drawPixelTexture(scene, 'px-cyber-neon-skeleton-0', CYBER_ENFORCER_0, CYBER_ENFORCER_PALETTE, 4);
  drawPixelTexture(scene, 'px-cyber-neon-skeleton-1', CYBER_ENFORCER_1, CYBER_ENFORCER_PALETTE, 4);
  // CH.5 Celestial Fall (Bespoke Astral & Void Guardians)
  drawPixelTexture(scene, 'px-celestial-fall-slime-0', CELESTIAL_WISP_0, CELESTIAL_WISP_PALETTE, 3);
  drawPixelTexture(scene, 'px-celestial-fall-slime-1', CELESTIAL_WISP_1, CELESTIAL_WISP_PALETTE, 3);
  drawPixelTexture(scene, 'px-celestial-fall-goblin-0', CELESTIAL_ACOLYTE_0, CELESTIAL_ACOLYTE_PALETTE, 4);
  drawPixelTexture(scene, 'px-celestial-fall-goblin-1', CELESTIAL_ACOLYTE_1, CELESTIAL_ACOLYTE_PALETTE, 4);
  drawPixelTexture(scene, 'px-celestial-fall-skeleton-0', CELESTIAL_GUARD_0, CELESTIAL_GUARD_PALETTE, 4);
  drawPixelTexture(scene, 'px-celestial-fall-skeleton-1', CELESTIAL_GUARD_1, CELESTIAL_GUARD_PALETTE, 4);
  drawPixelTexture(scene, 'px-demon-0', DEMON_0, DEMON_PALETTE, 6);
  drawPixelTexture(scene, 'px-demon-1', DEMON_1, DEMON_PALETTE, 6);
  drawPixelTexture(scene, 'px-frostLich-0', FROST_LICH_0, FROST_LICH_PALETTE, 6);
  drawPixelTexture(scene, 'px-frostLich-1', FROST_LICH_1, FROST_LICH_PALETTE, 6);
  drawPixelTexture(scene, 'px-infernoTitan-0', INFERNO_TITAN_0, INFERNO_TITAN_PALETTE, 6);
  drawPixelTexture(scene, 'px-infernoTitan-1', INFERNO_TITAN_1, INFERNO_TITAN_PALETTE, 6);
  drawPixelTexture(scene, 'px-cyberMech-0', CYBER_MECH_0, CYBER_MECH_PALETTE, 6);
  drawPixelTexture(scene, 'px-cyberMech-1', CYBER_MECH_1, CYBER_MECH_PALETTE, 6);
  drawPixelTexture(scene, 'px-voidSeraph-0', VOID_SERAPH_0, VOID_SERAPH_PALETTE, 6);
  drawPixelTexture(scene, 'px-voidSeraph-1', VOID_SERAPH_1, VOID_SERAPH_PALETTE, 6);
  drawPixelTexture(scene, 'px-village', VILLAGE_GRID, VILLAGE_PALETTE, 5);
  drawPixelTexture(scene, 'px-castle', CASTLE_GRID, CASTLE_PALETTE, 8);
  drawPixelTexture(scene, 'px-tree-green', TREE_GRID, TREE_PALETTE_GREEN, 4);
  drawPixelTexture(scene, 'px-tree-dark', TREE_GRID, TREE_PALETTE_DARK, 4);
  drawPixelTexture(scene, 'px-tree-snow', TREE_GRID, TREE_SNOW_PALETTE, 4);
  drawPixelTexture(scene, 'px-ice-crystal', ICE_CRYSTAL_GRID, ICE_CRYSTAL_PALETTE, 4);
  drawPixelTexture(scene, 'px-magma-pillar', MAGMA_PILLAR_GRID, MAGMA_PILLAR_PALETTE, 4);
  drawPixelTexture(scene, 'px-rock-ash', ROCK_GRID, ROCK_PALETTE, 4);
  drawPixelTexture(scene, 'px-crystal', CRYSTAL_GRID, CRYSTAL_PALETTE, 4);
  drawPixelTexture(scene, 'px-coin', COIN_GRID, COIN_PALETTE, 4);
  drawPixelTexture(scene, 'px-goddess-0', GODDESS_A_0, GODDESS_A_PALETTE, 5);
  drawPixelTexture(scene, 'px-goddess-1', GODDESS_A_1, GODDESS_A_PALETTE, 5);
  drawPixelTexture(scene, 'px-goddess-astral-0', GODDESS_B_0, GODDESS_B_PALETTE, 5);
  drawPixelTexture(scene, 'px-goddess-astral-1', GODDESS_B_1, GODDESS_B_PALETTE, 5);
  drawPixelTexture(scene, 'px-goddess-blossom-0', GODDESS_C_0, GODDESS_C_PALETTE, 5);
  drawPixelTexture(scene, 'px-goddess-blossom-1', GODDESS_C_1, GODDESS_C_PALETTE, 5);
}
