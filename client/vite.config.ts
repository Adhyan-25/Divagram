import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The dev server proxies /api to the Express server so the browser only talks to one origin.
export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { output: { manualChunks: { vendor: ["react", "react-dom", "react-router-dom"], charts: ["recharts"] } } } },
  server: { port: 5173, proxy: { "/api": { target: process.env.VITE_API_TARGET ?? "http://localhost:4000", changeOrigin: true } } },
});
