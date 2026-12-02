import { defineConfig } from 'vite'

export default defineConfig({
  define: { "process.env.NODE_ENV": JSON.stringify("production") },

  build: {
    outDir: 'dist-spa',
    lib: {
      entry: 'spa/main.js',
      name: 'ZivoSaleroomFixture',
      formats: ['iife'],
      fileName: () => 'salerooms.js',
    },
  },
})
