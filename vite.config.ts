import { fileURLToPath, URL } from 'node:url'

import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'

export default defineConfig({
  plugins: [
    vue(),
    dts({
      tsconfigPath: './tsconfig.app.json',
      include: ['src/**/*.ts', 'src/**/*.vue'],
      exclude: ['demo/**/*', 'tests/**/*'],
      insertTypesEntry: true,
      copyDtsFiles: true,
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
      name: 'FcwVueLib',
      fileName: 'fcw-vue-lib',
      formats: ['es'],
      cssFileName: 'fcw-vue-lib',
    },
    rollupOptions: {
      external: ['vue', 'vue-router', 'axios', 'cos-js-sdk-v5', 'dompurify'],
    },
    sourcemap: true,
  },
})
