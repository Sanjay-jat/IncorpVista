import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // `npm run dev` uses the deployed lookup API. Production is same-origin.
  server: { proxy: { "/api": { target: "https://filesure-ten.vercel.app", changeOrigin: true } } },
});
