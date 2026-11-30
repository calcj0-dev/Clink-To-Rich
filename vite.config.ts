import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// バージョンは package.json の1か所で持ち、ビルド時に埋め込む（設計書 5.8・共通の決まり C1）
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string };

export default defineConfig({
  // どこに置いても動くよう相対パスにする（設計書 5.1）
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    rollupOptions: {
      // ゲーム（index.html）と、オーナー用のランキングの管理ページ（admin.html。ゲームからはリンクしない）
      input: { main: 'index.html', admin: 'admin.html' },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
