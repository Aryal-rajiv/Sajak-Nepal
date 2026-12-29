import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: './tests/globalSetup.ts',
    setupFiles: './tests/setup.ts',
    hookTimeout: 30_000,
    // Test files share one MongoDB server but each uses its own database.
    maxWorkers: 4,
  },
});
