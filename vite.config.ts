/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// ponytail: plain Vite build; @cloudflare/vite-plugin v2 no longer reads wrangler.jsonc.
export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist/client' },
  test: { environment: 'node' },
});
