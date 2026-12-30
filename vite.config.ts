import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
import path from "node:path";

function isPortOpen(port: number, host = "127.0.0.1"): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => {
      resolve(false);
    });
  });
}

function autoStartPythonEngine(): Plugin {
  let child: ChildProcess | null = null;

  return {
    name: "auto-start-python-engine",
    apply: "serve",
    async configureServer(server) {
      const alreadyRunning = await isPortOpen(8765);
      if (!alreadyRunning) {
        const scriptPath = path.resolve(__dirname, "python-backend", "local_server.py");
        child = spawn("python", [scriptPath], {
          stdio: "ignore",
          windowsHide: true,
        });
        child.on("error", () => {
          child = null;
        });
      }

      server.httpServer?.once("close", () => {
        if (child && !child.killed) {
          child.kill();
          child = null;
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), autoStartPythonEngine()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      ignored: ["**/src-tauri/**", "**/python-backend/**"],
    },
  },
  envPrefix: ["VITE_", "TAURI_ENV_*"],
  build: {
    target: "es2021",
    minify: "esbuild",
    sourcemap: false,
  },
});
