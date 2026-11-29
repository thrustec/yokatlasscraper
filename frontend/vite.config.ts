import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// "onizleme" modu: her şeyi tek bir index.html'e gömer, örnek veriyle çalışır.
// Claude'un yayınladığı önizleme bağlantısı bu modla üretilir. Normal derleme (npm run build) sunucu içindir.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'onizleme' ? [viteSingleFile()] : [])],
  base: mode === 'onizleme' ? './' : '/',
  server: {
    port: 5173,
    // Geliştirirken API isteklerini backend'e yönlendir (adres .env.local içindeki VITE_API_PROXY).
    proxy: process.env.VITE_API_PROXY
      ? { '/api': { target: process.env.VITE_API_PROXY, changeOrigin: true } }
      : undefined,
  },
  build: { chunkSizeWarningLimit: 1500 },
}));
