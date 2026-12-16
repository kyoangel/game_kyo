// Only the website build uses GA. Native and portal game builds share the same sources.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { analyticsHead } from '../site/src/analytics.ts';
import { faviconLink } from '../site/src/render.ts';

const publicDir = process.argv[2];
if (!publicDir) throw new Error('需要部署目錄');
for (const path of ['404.html', 'merge10/index.html']) {
  const file = join(publicDir, path);
  if (path === '404.html' && !existsSync(file)) continue;
  let html = readFileSync(file, 'utf8').replace(/<!-- ga:start -->[\s\S]*?<!-- ga:end -->\n?/g, '');
  if (!html.includes('</head>')) throw new Error(`缺少 head：${path}`);
  if (path === '404.html') {
    // Pages can serve this hand-maintained file at a missing URL on any level.
    html = html.replace(/<link\b[^>]*\srel=(["'])(?:shortcut\s+)?icon\1[^>]*>[ \t]*\r?\n?/gi, '');
    html = html.replace('</head>', `${faviconLink('/')}\n</head>`);
  }
  const head = analyticsHead('/');
  writeFileSync(file, html.replace('</head>', `<!-- ga:start -->\n${head}\n<!-- ga:end -->\n</head>`));
}
