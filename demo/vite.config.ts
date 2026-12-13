import { fileURLToPath, URL } from 'node:url'

import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

import { fcwDemoMockPlugin } from './mock-api.ts'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [vue(), fcwDemoMockPlugin()],
  resolve: {
    alias: [
      {
        find: '@furrychatworld/fcw-vue-lib/styles.css',
        replacement: fileURLToPath(new URL('../src/styles/index.css', import.meta.url)),
      },
      {
        find: /^@furrychatworld\/fcw-vue-lib$/,
        replacement: fileURLToPath(new URL('../src/index.ts', import.meta.url)),
      },
    ],
  },
  server: {
    host: '127.0.0.1',
    port: 5180,
  },
})
