import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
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
