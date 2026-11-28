import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The browser matcher needs the same dataset the backend ships. Serving and
// emitting the backend's own file keeps exactly one copy in the repository, so
// a scheme edited there is live in the browser build with no sync step.
const DATASET = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../backend/src/database/schemes.json',
);

const datasetPlugin = () => ({
  name: 'sarkari-schemes-dataset',

  configureServer(server) {
    server.middlewares.use('/schemes.json', (_request, response, next) => {
      fs.readFile(DATASET, (error, data) => {
        if (error) {
          next(error);
          return;
        }
        response.setHeader('Content-Type', 'application/json');
        response.setHeader('Cache-Control', 'no-cache');
        response.end(data);
      });
    });
  },

  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'schemes.json',
      source: fs.readFileSync(DATASET, 'utf-8'),
    });
  },
});

export default defineConfig({
  plugins: [react(), datasetPlugin()],
  build: {
    rollupOptions: {
      output: {
        // One 890 kB vendor chunk meant every page downloaded the whole lot
        // before it could paint. Split by family so each route only pulls what
        // it uses, and let the browser cache them independently.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;

          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
            return 'react';
          }
          if (id.includes('react-router')) return 'router';
          if (id.includes('framer-motion') || id.includes('motion-dom') || id.includes('motion-utils')) {
            return 'motion';
          }
          if (id.includes('lucide-react')) return 'icons';
          if (id.includes('i18next')) return 'i18n';
          if (id.includes('react-hook-form') || id.includes('@hookform') || id.includes('zod')) {
            return 'forms';
          }
          if (id.includes('axios')) return 'http';
          if (id.includes('@sentry')) return 'monitoring';
          if (id.includes('idb')) return 'storage';

          return 'vendor';
        },
      },
    },
    chunkSizeWarningLimit: 400,
  },
});
