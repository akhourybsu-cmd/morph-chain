import { searchPages } from "./scripts/search-pages";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// Plugin to generate version.json on build
const versionPlugin = () => ({
  name: 'version-generator',
  generateBundle(this: { emitFile: (asset: { type: 'asset'; fileName: string; source: string }) => void }) {
    const version = {
      version: process.env.npm_package_version || "1.0.0",
      timestamp: new Date().toISOString(),
      buildTime: Date.now()
    };

    this.emitFile({
      type: 'asset',
      fileName: 'version.json',
      source: JSON.stringify(version, null, 2),
    });
    console.log('✓ Generated version.json:', version.timestamp);
  }
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(), 
    mode === "development" && componentTagger(),
    versionPlugin(), searchPages()
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ['react', 'react-dom'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/react-router')) return 'react-vendor';
          if (id.includes('@supabase')) return 'supabase-vendor';
          if (id.includes('@radix-ui')) return 'radix-vendor';
          if (id.includes('recharts')) return 'charts-vendor';
          if (id.includes('date-fns')) return 'date-vendor';
        },
      },
    },
  },
}));
