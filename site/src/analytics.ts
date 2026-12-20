import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const script = readFileSync(new URL('../static/analytics.js', import.meta.url));
const version = createHash('sha256').update(script).digest('hex').slice(0, 10);

export function analyticsHead(root: string): string {
  return `<script src="${root}static/analytics.js?v=${version}"></script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-Q92BN5T9TH"></script>`;
}
