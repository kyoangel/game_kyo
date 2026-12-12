import { defineConfig } from 'vite'

export default defineConfig({
  base: '/merge10x/',
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
})
