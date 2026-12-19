import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'vendor-charts', test: /node_modules[\\/](recharts|d3-|victory-vendor)[\\/]/ },
            { name: 'vendor-motion', test: /node_modules[\\/](framer-motion|motion-)[\\/]/ },
          ],
        },
      },
    },
  },
});
