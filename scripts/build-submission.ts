// Offline, SDK-free, English-only portal upload: node scripts/build-submission.ts <slug>
// Writes submission/<slug>/build (files to upload) and submission/<slug>/<slug>-v<version>.zip.
import { readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, mergeConfig, type Plugin } from 'vite';
import { createGameViteConfig } from '../packages/game-kit/vite-config.ts';
import { zipDirectory } from './build-portals.ts';
import { checkArtifact } from './check-artifact.ts';
import { GAMES_DIR, loadGames } from './lib/games.ts';

const FORBIDDEN: ReadonlyArray<[RegExp, string]> = [
  [/[㐀-鿿]/, 'Chinese text'],
  [/kyoangel|kyolai|ecpay/i, 'personal identity'],
  [/crazygames\.com|gamedistribution\.com/i, 'portal SDK URL (crazygames or gamedistribution)'],
  [/googletagmanager|google-analytics|cloudflareinsights|gtag\(|kymiTrack/i, 'tracking (googletagmanager, analytics)'],
];

/** Everything that makes a directory unfit for upload; empty means ready. */
export function submissionProblems(dir: string): string[] {
  const problems = checkArtifact(dir, 'crazygames');
  for (const entry of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
    if (!/\.(html|js|css|json|svg)$/.test(entry)) continue;
    const text = readFileSync(join(dir, entry), 'utf8');
    for (const [pattern, reason] of FORBIDDEN) if (pattern.test(text)) problems.push(`${reason} in ${entry}`);
  }
  return problems;
}

/** Drops zh-TW text from the bundle and adds the touch CSS portals ask for. The own-site build is untouched. */
const englishOnly: Plugin = {
  name: 'submission-english-only',
  enforce: 'pre',
  transform(code, id) {
    if (id.endsWith('/game.json')) {
      return JSON.stringify(JSON.parse(code, (key, value: unknown) => (key === 'zh-TW' ? undefined : value)));
    }
    if (id.endsWith('/builtinStrings.ts')) return code.replace(/\n {2}'zh-TW': \{[\s\S]*?\n {2}\},/, '');
    if (id.endsWith('/strings.zh-TW.ts')) return 'export const zhTW = {};';
    // The own-site sponsor button never shows here; drop its tracking call too.
    if (id.endsWith('/TitleScene.ts')) return code.replace(/^.*kymiTrack\?\.\(.*$/m, '');
    return undefined;
  },
  transformIndexHtml: (html) => html.replace('</style>', '  body { -webkit-user-select: none; user-select: none; }\n    </style>'),
};

async function main(slug: string | undefined): Promise<number> {
  const game = loadGames().find((g) => g.slug === slug);
  if (!game) {
    console.error('usage: node scripts/build-submission.ts <slug>');
    return 2;
  }
  const root = resolve('submission', game.slug);
  const outDir = join(root, 'build');
  const config = createGameViteConfig(join(GAMES_DIR, game.slug), { PLATFORM: 'standalone', GAME_OUT_DIR: outDir });
  await build(mergeConfig(config, { configFile: false, logLevel: 'warn', plugins: [englishOnly] }));
  // The site card art is not used by the game itself.
  rmSync(join(outDir, game.cover), { force: true });
  const problems = submissionProblems(outDir);
  if (problems.length > 0) {
    for (const problem of problems) console.error(`[submission] ${problem}`);
    return 1;
  }
  const zip = join(root, `${game.slug}-v${game.version}.zip`);
  zipDirectory(outDir, zip);
  console.log(`[submission] ${outDir}\n[submission] ${zip} (${statSync(zip).size} bytes)`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(await main(process.argv[2]));
