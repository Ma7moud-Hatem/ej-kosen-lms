import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Relative base ('./') guarantees the same build works on:
// - GitHub Pages (/ej-kosen-lms/)
// - Capacitor Android WebView (https://localhost/)
// - Custom domains (/)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 1200,
  },
  optimizeDeps: {
    exclude: ['pdfjs-dist'],
  },
});
