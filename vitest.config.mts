import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    test: {
      environment: "node",
      include: ["__test__/**/*.test.ts"],
      fileParallelism: false,
      env: {
        DATABASE_URL: process.env.DATABASE_URL ?? env.DATABASE_URL ?? "",
      },
    },
  };
});
