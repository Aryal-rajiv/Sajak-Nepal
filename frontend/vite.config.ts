import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Same-origin in development too, exactly like the production rewrite.
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://localhost:4000' } },
  test: { environment: 'jsdom', setupFiles: './tests/setup.ts' },
});
