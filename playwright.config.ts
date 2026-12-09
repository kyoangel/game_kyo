import { defineConfig } from '@playwright/test';

const serve = (dir: string, port: number) => ({
  command: `node scripts/serve-static.ts ${dir} ${port}`,
  port,
  reuseExistingServer: !process.env.CI,
});

export default defineConfig({
  testDir: 'e2e',
  // CI renders WebGL in software on 2 vCPUs: game time runs slower than the clock (see e2e/fixtures/slow.ts).
  timeout: process.env.CI ? 240_000 : 30_000,
  expect: { timeout: process.env.CI ? 40_000 : 5_000 },
  retries: process.env.CI ? 1 : 0,
  webServer: [
    serve('dist/local', 5180),
    serve('dist/portals-smoke/crazygames', 5181),
    serve('dist/portals-smoke/gamedistribution', 5182),
    serve('dist/site', 5183),
  ],
  use: { baseURL: 'http://localhost:5180' },
});
