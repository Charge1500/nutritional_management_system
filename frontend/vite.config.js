import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
    coverage: {
      provider: 'v8',
      reporter: [
        'text',   // resumen en consola
        'html',   // reporte navegable en coverage/index.html
        'lcov',   // para integrar con CI / GitHub
      ],
      include: [
        'src/**/*.{js,jsx}',
      ],
      exclude: [
        'src/tests/**',
        'src/**/*.test.{js,jsx}',
        'src/**/*.spec.{js,jsx}',
        'src/main.jsx',
        'src/setupTests.js',
      ],
    },
  },
});
