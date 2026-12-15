import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    {
      // O Worker importa os prompts .md como texto; nos testes fazemos o mesmo.
      name: 'md-como-texto',
      transform(code, id) {
        if (id.endsWith('.md')) return { code: `export default ${JSON.stringify(code)};`, map: null };
      },
    },
  ],
  test: {
    include: ['**/test/**/*.test.js'],
    exclude: ['**/node_modules/**'],
  },
});
