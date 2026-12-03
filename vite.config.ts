import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

function productionCsp(): Plugin {
  return {
    name: "modstack-production-csp",
    apply: "build",
    transformIndexHtml(html) {
      const content = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: http://127.0.0.1:8787 https:",
        "font-src 'self' data:",
        "connect-src 'self' http://127.0.0.1:8787 https:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ].join("; ");
      return {
        html,
        tags: [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content }, injectTo: "head-prepend" }],
      };
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), productionCsp()],
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8787",
    },
  },
});
