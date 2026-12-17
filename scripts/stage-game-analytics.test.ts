import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { analyticsHead } from '../site/src/analytics.ts';
import { faviconLink } from '../site/src/render.ts';

const script = fileURLToPath(new URL('./stage-game-analytics.ts', import.meta.url));
const gaBlock = `<!-- ga:start -->\n${analyticsHead('/')}\n<!-- ga:end -->\n`;
const cleanMerge10 = '<!doctype html>\n<html><head><title>Merge10</title>\n</head><body></body></html>\n';

it.each([
  ['clean', cleanMerge10],
  ['previously staged', cleanMerge10.replace('</head>', `${gaBlock}</head>`)],
])('preserves 404 analytics and leaves a %s Merge10 page free of GA', (_name, merge10Html) => {
  const dir = mkdtempSync(join(tmpdir(), 'stage-game-analytics-'));
  try {
    const missingPage = join(dir, '404.html');
    const merge10Page = join(dir, 'merge10', 'index.html');
    const head = '<!doctype html>\n<html><head><title>404</title>\n';
    const tail = '</head><body>Not found</body></html>\n';
    const expected404 = `${head}${faviconLink('/')}\n${gaBlock}${tail}`;
    writeFileSync(missingPage, `${head}<link rel="shortcut icon" href="old.ico">\n${gaBlock}${tail}`);
    mkdirSync(join(dir, 'merge10'));
    writeFileSync(merge10Page, merge10Html);

    for (let run = 0; run < 2; run++) {
      execFileSync(process.execPath, [script, dir]);
      const html404 = readFileSync(missingPage, 'utf8');
      const htmlMerge10 = readFileSync(merge10Page, 'utf8');
      expect(html404.match(/<!-- ga:start -->/g)).toHaveLength(1);
      expect(html404).toBe(expected404);
      expect(htmlMerge10).not.toMatch(/googletagmanager|G-Q92BN5T9TH|\/static\/analytics\.js|ga:start/);
      expect(htmlMerge10).toBe(cleanMerge10);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
