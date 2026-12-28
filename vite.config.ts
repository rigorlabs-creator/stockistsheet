import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    minify: 'esbuild',
    modulePreload: false,
    target: 'es2022',
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]',
        manualChunks(id) {
          if (id.includes('sampleProductSvgs')) return 'svgs';
          if (id.includes('pdfGenerator')) return 'pdf';
          if (id.includes('/src/ui/')) return 'ui';
          if (id.includes('/src/domain/') || id.includes('/src/storage/')) return 'domain';
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    globals: true,
  },
});
