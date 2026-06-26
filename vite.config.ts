import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import leanixPlugin from '@sap/vite-plugin-leanix-custom-report';

export default defineConfig({
  plugins: [react(), leanixPlugin()],
});
