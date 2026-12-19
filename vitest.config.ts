import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@platform/active': fileURLToPath(new URL('./packages/platform/src/adapters/local.ts', import.meta.url)),
    },
  },
  define: { __GK_TEST_HOOKS__: 'false', __GK_GD_GAME_ID__: '""' },
  test: {
    include: [
      'packages/*/src/**/*.test.ts',
      'games/*/src/**/*.test.ts',
      'site/**/*.test.ts',
      'scripts/**/*.test.ts',
      'prototypes/*/test/**/*.test.ts',
    ],
    exclude: ['**/node_modules/**', '**/dist/**'],
    environment: 'node',
    // Node 26 ships a global localStorage getter that shadows jsdom's; disable it so jsdom tests get jsdom's storage.
    poolOptions: { forks: { execArgv: ['--no-experimental-webstorage'] } },
  },
});
