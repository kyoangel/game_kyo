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

function drawHeroBodyAndGear(
  ctx: CanvasRenderingContext2D,
  frame: 0 | 1,
  helm: ArmorHelm,
  shape: WeaponShape,
  hasShield: boolean,
  pal: Palette,
  scale: number,
  character: HeroCharacter = 'hero',
  masterForm = false,
): void {
  const px = (x: number, y: number, ch: string) => {
    const color = pal[ch];
    if (!color) return;
    ctx.fillStyle = color;
    ctx.fillRect(x * scale, y * scale, scale, scale);
  };
  const rect = (x: number, y: number, w: number, h: number, ch: string) => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) px(x + dx, y + dy, ch);
  };

  const bob = frame === 1 ? 1 : 0;

  if (character === 'goddess' && masterForm) {
    // True Time Goddess A: draw the exact 24x24 revival cutscene sprite (halo + feathered wings + celestial gown)
    // scaled cleanly onto the hero canvas (omitting her built-in staff so she wields your equipped weapon & shield!).
    const gRows = frame === 1 ? GODDESS_A_1 : GODDESS_A_0;
    const gScale = 2; // 24*2 = 48px inside 80x56 hero canvas
    const offX = 8; // centers her body at x=32px (matching Hero body center!)
    const offY = 4;
    for (let gy = 0; gy < gRows.length; gy++) {
      const row = gRows[gy];
      for (let gx = 0; gx < row.length; gx++) {
        const ch = row[gx];
        if (ch === '.') continue;
        // Skip Goddess A's built-in right-hand staff so your equipped Weapon renders cleanly in her hand
        if (gx >= 17 && gy >= 11 && gy <= 18 && (ch === 'Y' || ch === 'C')) continue;
        const col = GODDESS_A_PALETTE[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(offX + gx * gScale, offY + gy * gScale, gScale, gScale);
      }
    }
  } else if (character === 'goddess') {
    // Fallen Goddess (Goddess A without divine halo & wings — long golden wavy hair + graceful dress)
    // Flowing golden back hair cascading down shoulders
    rect(3, 2 + bob, 9, 8, 'F');
    rect(3, 8 + bob, 2, 3, 'f');
    rect(10, 8 + bob, 2, 3, 'f');
    px(2, 5 + bob, 'f');
    px(12, 5 + bob, 'f');

    // Flowing dress / skirt (tinted by equipped Armor)
    rect(5, 6 + bob, 5, 4, 'B');
    rect(4, 9 + bob, 7, 2, 'B');
    rect(4, 11 + bob, 7, 1, 'b');
    rect(5, 8 + bob, 5, 1, 'Y'); // golden waist sash
    // Delicate boots peeking beneath dress hem
    if (frame === 0) {
      px(5, 12, 'D');
      px(9, 12, 'D');
    } else {
      px(4, 12, 'D');
      px(10, 12, 'D');
    }

    // Soft peach face framed by golden hair, sapphire eyes & rosy blush
    rect(5, 3 + bob, 5, 3, 'S');
    px(6, 4 + bob, 'E');
    px(8, 4 + bob, 'E');
    px(5, 5 + bob, 'P'); // rosy blush
    px(9, 5 + bob, 'P');
    // Golden bangs & side locks framing face
    rect(5, 1 + bob, 5, 2, 'F');
    px(5, 2 + bob, 'f');
    px(9, 2 + bob, 'f');
    rect(4, 2 + bob, 1, 5, 'F');
    rect(10, 2 + bob, 1, 5, 'F');
    if (helm === 'kingCrown' || helm === 'crownIce') {
      // Subtle tiara accent when wearing crown armors
      px(6, 0 + bob, 'Y');
      px(7, 0 + bob, 'H');
      px(8, 0 + bob, 'Y');
    }
  } else if (character === 'hero' && masterForm) {
    // Legendary Chrono Paladin (Hero Master Form — never overridden by armor!)
    // 1. Wide royal crimson-and-gold billowing hero cape (visible even when holding a shield!)
    rect(0, 6 + bob, 1, 5, 'r');
    rect(1, 5 + bob, 3, 7, 'R');
    rect(1, 10 + bob, 4, 2, 'r');
    px(1, 11 + bob, 'P'); // golden cape hem trim
    rect(10, 6 + bob, 2, 5, 'R');
    px(11, 10 + bob, 'r');
    px(10, 11 + bob, 'P');

    // 2. Sculpted golden heroic hair + radiant Chrono Crown/Circlet
    px(5, 0 + bob, 'P');
    px(7, 0 + bob, 'P');
    px(9, 0 + bob, 'P');
    rect(5, 1 + bob, 5, 1, 'F');
    px(4, 1 + bob, 'f');
    px(10, 1 + bob, 'f');
    rect(4, 2 + bob, 7, 1, 'F');
    px(4, 3 + bob, 'f');
    px(10, 3 + bob, 'f');

    // 3. Determined Hero face with bright sapphire eyes
    rect(5, 3 + bob, 5, 3, 'S');
    px(6, 4 + bob, 'E');
    px(8, 4 + bob, 'E');
    // Cyan headband / chrono circlet ribbon
    rect(5, 2 + bob, 5, 1, 'h');

    // 4. Gleaming royal-white & sapphire Paladin plate + golden pauldrons + glowing chrono-core!
    rect(5, 6 + bob, 5, 4, 'B');
    rect(5, 9 + bob, 5, 1, 'b');
    px(4, 6 + bob, 'P'); // golden pauldrons
    px(10, 6 + bob, 'P');
    px(7, 7 + bob, 'h'); // glowing cyan chrono-core emblem
    rect(5, 8 + bob, 5, 1, 'P'); // golden knight belt
    if (frame === 0) {
      rect(5, 10, 2, 3, 'b');
      rect(8, 10, 2, 3, 'b');
      px(5, 10, 'P');
      px(9, 10, 'P');
    } else {
      rect(4, 10, 2, 3, 'b');
      rect(9, 10, 2, 3, 'b');
      px(4, 10, 'P');
      px(10, 10, 'P');
    }
  } else if (character === 'prince') {
    // Son of the Demon Lord (Alucardo): signature gothic look (never overridden by armor!)
    // 1. Wide dramatic high-collar vampire cape (crimson lining + dark obsidian outer edge — visible even with shield!)
    // High pointed Dracula collar rising behind both sides of neck/head
    px(2, 3 + bob, 'H');
    px(3, 3 + bob, 'R');
    px(11, 3 + bob, 'R');
    px(12, 3 + bob, 'H');
    px(2, 4 + bob, 'H');
    rect(3, 4 + bob, 2, 2, 'R');
    rect(10, 4 + bob, 2, 2, 'R');
    px(12, 4 + bob, 'H');

    // Sweeping billowing cape flaring left AND trailing right behind the coat
    rect(0, 6 + bob, 1, 5, 'H');
    rect(1, 5 + bob, 3, 7, 'R');
    rect(1, 10 + bob, 4, 2, 'r');
    px(0, 11 + bob, 'H');
    rect(10, 6 + bob, 2, 5, 'r');
    px(11, 10 + bob, 'H');
    px(10, 11 + bob, 'r');

    // 2. Sculpted silver-platinum hair (layered bangs & tapered side-locks with slate-silver shading — never a flat block!)
    // Hair crown with dark-silver outline & center part
    px(5, 0 + bob, 'f');
    rect(6, 0 + bob, 3, 1, 'F');
    px(9, 0 + bob, 'f');
    px(4, 1 + bob, 'f');
    rect(5, 1 + bob, 5, 1, 'F');
    px(7, 1 + bob, 'f'); // sleek center part
    px(10, 1 + bob, 'f');
    // Tapered flowing locks framing both sides of face
    px(4, 2 + bob, 'F');
    px(10, 2 + bob, 'F');
    px(4, 3 + bob, 'f');
    px(10, 3 + bob, 'f');
    px(4, 4 + bob, 'F');
    px(10, 4 + bob, 'F');
    px(4, 5 + bob, 'f');
    px(10, 5 + bob, 'f');

    // 3. Warm-pale aristocratic face with piercing crimson eyes & parted silver bangs
    rect(5, 3 + bob, 5, 3, 'S');
    rect(5, 2 + bob, 5, 1, 'F');
    px(7, 2 + bob, 'S'); // parted bangs showing forehead
    px(6, 4 + bob, 'E'); // crimson vampire eyes
    px(8, 4 + bob, 'E');

    // 4. Obsidian gothic coat with golden trim & crimson cravat + tall black boots
    rect(5, 6 + bob, 5, 4, 'B');
    rect(5, 9 + bob, 5, 1, 'b');
    px(5, 6 + bob, 'P'); // golden shoulder lapels
    px(9, 6 + bob, 'P');
    px(7, 6 + bob, 'P'); // golden cravat brooch
    px(7, 7 + bob, 'R'); // crimson cravat
    px(7, 8 + bob, 'P'); // golden belt clasp
    if (frame === 0) {
      rect(5, 10, 2, 3, 'K');
      rect(8, 10, 2, 3, 'K');
    } else {
      rect(4, 10, 2, 3, 'K');
      rect(9, 10, 2, 3, 'K');
    }
  } else {
    // 1. Cape (behind body)
    rect(2 - bob, 7 + bob, 2, 3, 'R');
    rect(3 - bob, 9 + bob, 2, 2, 'r');
    px(1 - bob, 8 + bob, 'K');

    // 2. Torso / Tunic + Boots
    rect(5, 6 + bob, 5, 4, 'B');
    rect(5, 9 + bob, 5, 1, 'b');
    px(7, 7 + bob, 'Y'); // belt buckle
    if (frame === 0) {
      rect(5, 10, 2, 2, 'D');
      rect(8, 10, 2, 2, 'D');
    } else {
      rect(4, 11, 2, 2, 'D');
      rect(9, 11, 2, 2, 'D');
    }
    // Outline torso
    rect(4, 6 + bob, 1, 4, 'K');
    rect(10, 6 + bob, 1, 4, 'K');

    // 3. Head + Skin + Eyes
    rect(5, 3 + bob, 5, 3, 'S');
    px(6, 4 + bob, 'K');
    px(8, 4 + bob, 'K');
    rect(4, 3 + bob, 1, 3, 'K');
    rect(10, 3 + bob, 1, 3, 'K');

    // 4. Distinct Armor Headgear Silhouette!
    switch (helm) {
      case 'hair':
        rect(5, 1 + bob, 5, 2, 'H');
        px(9, 2 + bob, 'h');
        rect(5, 0 + bob, 5, 1, 'K');
        break;
      case 'hood':
        rect(4, 1 + bob, 7, 2, 'H');
        rect(3, 2 + bob, 2, 3, 'h');
        rect(5, 0 + bob, 5, 1, 'K');
        break;
      case 'visor':
        rect(4, 1 + bob, 7, 3, 'H');
        rect(5, 3 + bob, 5, 1, 'h');
        px(6, 3 + bob, 'K');
        px(8, 3 + bob, 'K');
        rect(6, 0 + bob, 3, 1, 'R'); // knight plume!
        break;
      case 'horns':
        rect(5, 1 + bob, 5, 2, 'H');
        px(3, 0 + bob, 'Y'); px(4, 1 + bob, 'Y'); // left dragon horn
        px(11, 0 + bob, 'Y'); px(10, 1 + bob, 'Y'); // right dragon horn
        break;
      case 'crownIce':
        rect(5, 2 + bob, 5, 1, 'H');
        px(5, 0 + bob, 'H'); px(7, 0 + bob, 'W'); px(9, 0 + bob, 'H');
        px(5, 1 + bob, 'H'); px(7, 1 + bob, 'H'); px(9, 1 + bob, 'H');
        break;
      case 'shadow':
        rect(4, 1 + bob, 7, 5, 'H');
        rect(5, 3 + bob, 5, 2, 'K');
        px(6, 4 + bob, 'R'); // glowing crimson eyes!
        px(8, 4 + bob, 'R');
        break;
      case 'kingCrown':
        rect(4, 1 + bob, 7, 2, 'H');
        px(4, 0 + bob, 'H'); px(7, 0 + bob, 'H'); px(10, 0 + bob, 'H');
        px(7, 1 + bob, 'R'); // royal ruby gem!
        break;
    }
  }

  // 5. Distinct Weapon Silhouette (Right hand at x=11, y=7+bob)
  const wx = 11;
  const wy = 7 + bob;
  px(wx, wy, 'Y'); // hilt
  switch (shape) {
    case 'short':
      px(wx + 1, wy - 1, 'W');
      px(wx + 2, wy - 2, 'W');
      px(wx + 2, wy - 1, 'G');
      break;
    case 'long':
      for (let i = 1; i <= 4; i++) {
        px(wx + i, wy - i, 'W');
        px(wx + i, wy - i + 1, 'G');
      }
      break;
    case 'greatsword':
      px(wx, wy - 1, 'Y');
      px(wx + 1, wy, 'Y');
      for (let i = 1; i <= 5; i++) {
        px(wx + i, wy - i, 'W');
        px(wx + i + 1, wy - i, 'W');
        px(wx + i + 1, wy - i + 1, 'G');
      }
      break;
    case 'katana':
      px(wx + 1, wy - 1, 'W');
      px(wx + 2, wy - 2, 'W');
      px(wx + 3, wy - 3, 'W');
      px(wx + 4, wy - 4, 'W');
      px(wx + 5, wy - 4, 'G');
      px(wx + 6, wy - 5, 'W');
      break;
    case 'axe':
      // Long shaft + heavy double-bit axe head
      for (let i = 1; i <= 4; i++) px(wx + i, wy - i, 'D');
      rect(wx + 3, wy - 6, 3, 2, 'W');
      rect(wx + 4, wy - 4, 3, 2, 'G');
      px(wx + 6, wy - 5, 'W');
      break;
    case 'scythe':
      // Tall staff + curving grim reaper crescent blade
      for (let i = 0; i <= 5; i++) px(wx + 2, wy - i, 'D');
      px(wx + 3, wy - 5, 'W');
      px(wx + 4, wy - 5, 'W');
      px(wx + 5, wy - 4, 'W');
      px(wx + 6, wy - 3, 'G');
      px(wx + 5, wy - 2, 'G');
      break;
    case 'excalibur':
      // Winged crossguard + radiant long golden blade
      px(wx - 1, wy - 1, 'Y');
      px(wx + 1, wy + 1, 'Y');
      for (let i = 1; i <= 6; i++) {
        px(wx + i, wy - i, 'W');
        px(wx + i + 1, wy - i, 'G');
      }
      px(wx + 6, wy - 7, 'W');
      break;
  }

  // 6. Optional Off-Hand Shield (only when 1H weapon + Shield equipped!)
  if (hasShield) {
    rect(2, 6 + bob, 3, 4, 'Q');
    rect(3, 7 + bob, 1, 2, 'q');
    px(1, 7 + bob, 'K');
    px(1, 8 + bob, 'K');
    px(3, 10 + bob, 'K');
  }
}

export function ensureHeroAppearance(
  scene: Phaser.Scene,
  weaponId: WeaponId,
  armorId: ArmorId,
  shieldId: ShieldId | null = null,
  character: HeroCharacter = 'hero',
  masterForm = false,
): [string, string] {
  const sTag = shieldId ?? 'none';
  const cTag = character === 'goddess' ? 'goddess-' : character === 'prince' ? 'prince-' : '';
  const mTag = masterForm && character !== 'prince' ? 'master-' : '';
  const k0 = `px-hero-${cTag}${mTag}${weaponId}-${armorId}-${sTag}-0`;
  const k1 = `px-hero-${cTag}${mTag}${weaponId}-${armorId}-${sTag}-1`;
  const w = getWeaponSpec(weaponId);
  const a = getArmorSpec(armorId);
  const s = getShieldSpec(shieldId);
  const isStarterGoddessDress = character === 'goddess' && armorId === 'tunic';
  const isGoddessMaster = character === 'goddess' && masterForm;
  const isHeroMaster = character === 'hero' && masterForm;
  const isPrince = character === 'prince';
  const pal: Palette = {
    ...HERO_PALETTE,
    S: isPrince ? '#f5dcc4' : character === 'goddess' ? '#ffe4cc' : HERO_PALETTE.S,
    F: isPrince ? '#e2e8f0' : '#facc15',
    f: isPrince ? '#64748b' : '#d97706',
    E: isPrince ? '#ef4444' : '#1d4ed8',
    P: isPrince || isHeroMaster ? '#facc15' : '#fb7185',
    H: isPrince ? '#1e1b2e' : isGoddessMaster ? '#ffffff' : a.helmColor,
    h: isGoddessMaster ? '#bae6fd' : isHeroMaster ? '#38bdf8' : a.helmShade,
    B: isPrince ? '#181425' : isGoddessMaster || isHeroMaster ? '#f8fafc' : isStarterGoddessDress ? '#e0f2fe' : a.tunicColor,
    b: isPrince ? '#090710' : isGoddessMaster ? '#bae6fd' : isHeroMaster ? '#1d4ed8' : isStarterGoddessDress ? '#7dd3fc' : a.tunicDark,
    R: isPrince || isHeroMaster ? '#dc2626' : isGoddessMaster ? '#38bdf8' : a.capeColor,
    r: isPrince || isHeroMaster ? '#7f1d1d' : a.capeDark,
    W: w.bladeColor,
    G: w.edgeColor,
    Y: isGoddessMaster ? '#facc15' : w.hiltColor,
    Q: s?.mainColor ?? '#b45309',
    q: s?.rimColor ?? '#fde047',
  };
  for (const [key, frame] of [[k0, 0], [k1, 1]] as const) {
    if (scene.textures.exists(key)) continue;
    const tex = scene.textures.createCanvas(key, 20 * 4, 14 * 4);
    if (!tex) continue;
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    drawHeroBodyAndGear(ctx, frame, a.helm, w.shape, s !== null, pal, 4, character, masterForm);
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
