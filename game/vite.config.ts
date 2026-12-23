/// <reference types="vitest/config" />
import { resolve } from 'path';
import { defineConfig, normalizePath } from 'vite';
import { configDefaults } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import { olaCopyrightPlugin } from '../packages/shared/build/olaCopyrightPlugin';

// Nguồn gốc duy nhất cho asset dùng chung (xem packages/shared/assets).
const sharedAssets = resolve(__dirname, '../packages/shared/assets');
// Project Cocos của Ola Farm có toolchain riêng; bản build nằm ở public/ola-farm.
const olaFarmProject = resolve(__dirname, 'ola-farm');

export default defineConfig({
  plugins: [
    react(),
    viteStaticCopy({
      targets: [
        { src: normalizePath(`${sharedAssets}/vip-icons/*`), dest: 'vip-icons', rename: { stripBase: true } },
        { src: normalizePath(`${sharedAssets}/ola_smiley_online.png`), dest: '.', rename: { stripBase: true } },
      ],
    }),
    olaCopyrightPlugin(),
  ],
  worker: {
    plugins: () => [olaCopyrightPlugin({ emitLicenseFile: false })],
  },
  resolve: {
    alias: {
      '@ola/shared': resolve(__dirname, '../packages/shared/src'),
    },
  },
  build: {
    assetsInlineLimit(filePath) {
      // Caro controls image priority at runtime; data-URI inlining would force
      // even modal-only icons into the initial JavaScript chunk.
      const normalized = normalizePath(filePath);
      return normalized.includes('/game/caro/assets/') ||
        normalized.includes('/game/thirteen/assets/') ||
        normalized.includes('/game/xiangqi/assets/') ||
        normalized.includes('/game/tycoon/assets/')
        ? false
        : undefined;
    },
    rollupOptions: {
      input: {
        hub: resolve(__dirname, 'index.html'),
        caro: resolve(__dirname, 'caro/index.html'),
        wargod: resolve(__dirname, 'war-god/index.html'),
        thirteen: resolve(__dirname, 'thirteen/index.html'),
        xiangqi: resolve(__dirname, 'xiangqi/index.html'),
        tycoon: resolve(__dirname, 'tycoon/index.html'),
      },
    },
  },
  test: {
    exclude: [...configDefaults.exclude, 'ola-farm/**'],
  },
  server: {
    port: 5174,
    watch: {
      ignored: [`${normalizePath(olaFarmProject)}/**`],
    },
    proxy: {
      '/socket.io': {
        target: process.env.GAME_SERVER ?? 'http://localhost:8082',
        ws: true,
      },
      '/api/v1/ola-farm': {
        target: process.env.API_SERVER ?? 'http://localhost:8080',
      },
    },
  },
});
