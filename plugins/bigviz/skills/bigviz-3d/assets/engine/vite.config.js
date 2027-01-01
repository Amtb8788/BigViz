import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    // unfold nested rules: the browsers built into wall displays are often a few years old
    cssTarget: 'chrome107',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: { manualChunks: { three: ['three'] } }
    }
  }
})
