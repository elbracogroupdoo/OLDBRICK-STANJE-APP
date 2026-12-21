import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Buffer } from "node:buffer";

// PRIVREMENO (task 032): preview server ispisuje zahteve za stranice i dijagnostiku sa telefona
// (POST /__diag, vidi src/utils/scanDiag.js). Radi samo u `npm run preview`.
function previewDiagLog() {
  return {
    name: "preview-diag-log",
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const time = new Date().toLocaleTimeString("sr-RS");
        if (req.method === "POST" && req.url.startsWith("/__diag-img")) {
          const name = (new URL(req.url, "http://x").searchParams.get("name") || "slika").replace(/[^\w.-]/g, "_");
          const chunks = [];
          req.on("data", (chunk) => chunks.push(chunk));
          req.on("end", () => {
            const dir = path.join(os.tmpdir(), "oldbrick-scan-diag");
            fs.mkdirSync(dir, { recursive: true });
            const file = path.join(dir, `${Date.now()}-${name}`);
            fs.writeFileSync(file, Buffer.concat(chunks));
            console.log(`[diag-img ${time}] ${file}`);
            res.statusCode = 204;
            res.end();
          });
          return;
        }
        if (req.method === "POST" && req.url === "/__diag") {
          let body = "";
          req.on("data", (chunk) => (body += chunk));
          req.on("end", () => {
            console.log(`[diag ${time}] ${body}`);
            res.statusCode = 204;
            res.end();
          });
          return;
        }
        if (req.method === "GET" && !req.url.startsWith("/assets/") && !req.url.startsWith("/api/")) {
          console.log(`[req ${time}] GET ${req.url}`);
        }
        next();
      });
    },
  };
}

export default defineConfig(({ isPreview }) => ({
  // HTTPS (samopotpisan sertifikat) samo za `npm run preview`: kamera u stranici (getUserMedia)
  // na telefonu radi samo preko HTTPS-a (task 032). Dev server i build se ne menjaju.
  plugins: [react(), tailwindcss(), isPreview ? basicSsl() : null, isPreview ? previewDiagLog() : null],
  server: {
    host: "0.0.0.0",
    port: 5174,
    strictPort: true,
    proxy: {
      "/api": {
        target: "https://localhost:7073",
        changeOrigin: true,
        secure: false,
      },
    },
  },
  // Proba na telefonu (task 032): `npm run build` + `npm run preview`. Dev server (HMR) ponovo
  // ucitava stranicu kad se telefon vrati iz aplikacije kamere, pa se slika izgubi.
  preview: {
    host: "0.0.0.0",
    port: 4174,
    strictPort: true,
    proxy: {
      "/api": {
        target: "https://localhost:7073",
        changeOrigin: true,
        secure: false,
      },
    },
  },
}));
