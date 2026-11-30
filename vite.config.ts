import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// a relative base, so the same build works at https://<user>.github.io/business-game/ or any other path
export default defineConfig({
  plugins: [react()],
  base: './',
});
