import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import fs from "fs";

const directory = import.meta.dirname;
const host = process.env.TAURI_DEV_HOST;
const publicDir = path.resolve(directory, "assets");
const outDir = path.resolve(directory, "build");

export default defineConfig(async () => ({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "copy-public-without-models",
      apply: "build",
      closeBundle() {
        for (const entry of fs.readdirSync(publicDir)) {
          if (entry === "models") continue;
          fs.cpSync(path.join(publicDir, entry), path.join(outDir, entry), {
            recursive: true,
          });
        }
      },
    },
  ],
  publicDir,
  build: {
    outDir,
    copyPublicDir: false,
    chunkSizeWarningLimit: 2000,
    target: "esnext",
  },
  resolve: {
    alias: { "@": path.resolve(directory, "src") },
  },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    ...(host
      ? {
          host,
          hmr: { protocol: "ws", host, port: 1421 },
        }
      : { host: false }),
    watch: {
      ignored: ["**/backend/**"],
    },
  },
}));
