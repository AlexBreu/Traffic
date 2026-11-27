import { defineConfig } from 'vite';

// base relativo: funciona igual en localhost y en GitHub Pages (/Traffic/).
export default defineConfig({
  base: './',
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30000 },
});
