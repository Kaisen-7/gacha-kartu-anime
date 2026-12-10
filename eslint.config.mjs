import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Tanpa ini, `next lint` ikut memindai node_modules (ribuan error
    // no-require-imports dari file hasil generate, bukan kode proyek).
    "node_modules/**",
    // Folder perkakas cek visual (bukan kode aplikasi): berisi venv
    // Python Playwright + driver Node-nya, ribuan file .js/.d.ts hasil
    // bundle yang ikut ter-lint bila tidak diabaikan.
    "visual-check/**",
  ]),
]);

export default eslintConfig;
