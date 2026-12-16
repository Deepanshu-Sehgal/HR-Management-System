import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", ["VITE_API_URL", "REACT_APP_API_URL"]);
  const apiUrl = env.VITE_API_URL || env.REACT_APP_API_URL || "http://localhost:5000/api";
  return {
    // Older Redux slices read this key on startup, before any dashboard route renders.
    define: { "process.env.REACT_APP_API_URL": JSON.stringify(apiUrl) },
    plugins: [react()],
    server: {
      proxy: {
        "/api": "http://localhost:5000",
      },
    },
  };
});
