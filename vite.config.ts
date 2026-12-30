import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

export default defineConfig({
  base: '/sim-sppg/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src')
    }
  },
  logLevel: 'warn',
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      input: {
        simSppg: path.resolve(import.meta.dirname, 'index.html'),
        makerPencairan: path.resolve(import.meta.dirname, 'maker-pencairan/index.html')
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/exceljs')) {
            return 'exceljs'
          }
        }
      }
    }
  }
})
