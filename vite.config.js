import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Configure base path for GitHub Pages deployment.
// When deploying to https://<username>.github.io/<repo-name>/,
// set VITE_BASE_PATH=/<repo-name>/ in your build environment or GitHub Actions,
// or use './' for relative asset paths.
const base = process.env.VITE_BASE_PATH || './';

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
