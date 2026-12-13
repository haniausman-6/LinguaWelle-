import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';

// An isolated device frame is emitted for QA previews only, never for production.
const responsivePreview: Plugin = {
  name: 'responsive-preview',
  generateBundle() {
    if (process.env.VERCEL_ENV === 'preview') {
      this.emitFile({ type: 'asset', fileName: '__qa_responsive.html', source: readFileSync(new URL('./tests/fixtures/responsive-preview.html', import.meta.url), 'utf8') });
    }
  },
};

// Express in server.ts owns every API route in development and Vercel owns them in production.
export default defineConfig({
  plugins: [react(), tailwindcss(), responsivePreview],
  server: { hmr: process.env.DISABLE_HMR !== 'true' },
  build: {
    rollupOptions: { output: { manualChunks: { react: ['react', 'react-dom', 'react-dom/client'] } } },
  },
});
