import { defineConfig } from 'vite'
import vueTermui from 'vue-termui/vite'

export default defineConfig({
  plugins: [vueTermui()],
  build: {
    rollupOptions: {
      output: {
        banner: '#!/usr/bin/env node',
      },
    },
  },
})
