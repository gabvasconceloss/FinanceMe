/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

import pkg from './package.json' with { type: 'json' }

const THEME_LIGHT = '#f6f2ea'

/** casa arquivos de node_modules desses pacotes (Windows ou Linux) */
const pkgs = (...names: string[]) => new RegExp(`node_modules[/\\\\](${names.join('|')})[/\\\\]`)

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // "prompt" para podermos mostrar o aviso "Nova versão disponível — atualizar".
      // Ver src/components/layout/UpdatePrompt.tsx
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Caixa — Finanças do Gabriel',
        short_name: 'Caixa',
        description: 'Controle financeiro pessoal: quanto tenho em mãos, quem me deve e o que falta pagar.',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: THEME_LIGHT,
        theme_color: THEME_LIGHT,
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // só os alfabetos latinos das fontes vão para o cache offline
        globIgnores: ['**/*cyrillic*', '**/*vietnamese*', '**/*symbols*', '**/*greek*'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        // a versão nova assume as abas abertas assim que o usuário toca em "Atualizar"
        clientsClaim: true,
        // os dados não passam pelo service worker: o Firestore tem cache offline próprio (IndexedDB)
      },
      devOptions: { enabled: false },
    }),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    rolldownOptions: {
      output: {
        // bibliotecas grandes em arquivos separados: o navegador guarda cada uma
        // em cache e uma atualização do app só baixa o que mudou
        codeSplitting: {
          groups: [
            { name: 'firebase', test: pkgs('@firebase', 'firebase'), priority: 30 },
            { name: 'react', test: pkgs('react', 'react-dom', 'react-router', 'scheduler'), priority: 20 },
            { name: 'charts', test: pkgs('recharts', 'd3-[^/\\\\]+', 'victory-vendor', '@reduxjs', 'redux', 'immer', 'reselect'), priority: 20 },
            { name: 'motion', test: pkgs('motion', 'framer-motion', 'motion-dom', 'motion-utils'), priority: 20 },
            { name: 'ui', test: pkgs('radix-ui', '@radix-ui', 'vaul', 'sonner', 'lucide-react', '@floating-ui'), priority: 10 },
            { name: 'data', test: pkgs('@tanstack', 'idb-keyval', 'zod', 'react-hook-form', '@hookform'), priority: 10 },
          ],
        },
      },
    },
    // o SDK do Firestore sozinho tem ~640 kB (190 kB gzip) e não dá para dividir
    chunkSizeWarningLimit: 700,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
