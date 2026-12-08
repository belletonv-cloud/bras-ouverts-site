import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  // Servi sous /boutik/ du site Bras Ouverts (même projet Cloudflare Pages, fichiers statiques, sans fonction) :
  // voir src/chemin.js, racine/ et scripts/racine.js (assemblage dans le dist/ du site)
  base: '/boutik/',
  plugins: [vue()],
  resolve: {
    conditions: ['onnxruntime-web-use-extern-wasm'],
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  build: {
    outDir: 'dist/boutik',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Petits utilitaires communs (chargement différé de Vite, aides CommonJS) : à part. Sinon Rollup les
          // range dans vendor-admin, et TOUTES les pages publiques (galerie comprise) chargeaient ce fichier de
          // 880 Ko de l'outil de détourage, réservé à l'admin.
          if (id.includes('vite/preload-helper') || id.includes('commonjsHelpers') || id.includes('vite/modulepreload-polyfill')) {
            return 'aides'
          }
          if (id.includes('@imgly/background-removal') || id.includes('onnxruntime-web')) {
            return 'vendor-admin'
          }
        }
      }
    }
  }
})
