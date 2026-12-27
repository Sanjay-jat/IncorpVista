import { defineConfig } from "vitest/config";
export default defineConfig({ test: { coverage: { include: ["src/**", "frontend/**"], exclude: ["frontend/main.tsx"], reporter: ["text"] } } });
