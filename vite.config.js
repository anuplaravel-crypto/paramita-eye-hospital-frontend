import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    // Avoid resolving localhost to ::1 on machines where IPv6 loopback binds are restricted.
    host: '127.0.0.1',
    // Windows reserves TCP ports 5426-5525 on this machine, including 5500.
    port: 5800,
    strictPort: true,
    proxy: {
      // Laravel API → http://127.0.0.1:8000
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})


