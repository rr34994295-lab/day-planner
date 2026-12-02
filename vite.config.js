import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' 讓打包後的檔案可以放在任何子路徑（例如 GitHub Pages 的 /repo/）
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5173 },
});
