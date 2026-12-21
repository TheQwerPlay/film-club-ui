import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? (process.env.VITE_BASE ?? '/film-club-ui/') : '/',
  plugins: [react()],
  build: { outDir: 'dist', sourcemap: false, target: 'es2022' },
  server: { port: 5173 },
  test: {
    environment: './tests/environment.ts',
    globals: true,
    css: false,
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.test.*',
      '**/.{git,cache,vite}/**',
    ],
    setupFiles: ['./tests/setup.ts'],
    restoreMocks: true,
    testTimeout: 20000,
    hookTimeout: 20000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/lib/**', 'src/hooks/**', 'src/components/**', 'src/App.tsx'],
      exclude: ['src/main.tsx', 'src/**/*.d.ts'],
    },
  },
}));