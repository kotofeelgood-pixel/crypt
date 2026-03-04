import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
  server: {
    proxy: {
      // Прокси для DSS API: запросы идут через тот же origin, чтобы cookies сохранялись
      '/api/dss': {
        target: 'https://dss.cryptopro.ru',
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/api\/dss/, '/verify/rest/api'),
        configure: (proxy) => {
          proxy.on('proxyRes', (proxyRes, req, res) => {
            // Перезаписываем Set-Cookie: убираем Domain, чтобы cookie сохранялась для localhost
            const setCookie = proxyRes.headers['set-cookie']
            if (setCookie) {
              const rewritten = (Array.isArray(setCookie) ? setCookie : [setCookie]).map((cookie) => {
                return cookie
                  .split(';')
                  .map((part) => part.trim())
                  .filter((part) => !/^Domain=/i.test(part))
                  .join('; ')
              })
              proxyRes.headers['set-cookie'] = rewritten
            }
          })
        },
      },
    },
  },
})
