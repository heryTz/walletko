import path from "node:path";
import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  resolve: {
    alias: [
      {
        find: /^src\/(.*)\.fn$/,
        replacement: path.resolve(__dirname, "src/$1.fn.ts"),
      },
    ],
  },
  test: {
    projects: [
      {
        test: {
          name: "unit",
          environment: "node",
          globals: true,
          include: ["src/**/*.spec.ts"],
        },
      },
      {
        test: {
          name: "integration",
          environment: "node",
          globals: true,
          globalSetup: "./tests/setup/integration-db.ts",
          include: ["src/**/*.integration.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "ui",
          environment: "jsdom",
          globals: true,
          mockReset: true,
          setupFiles: ["./tests/setup/ui.ts"],
          include: ["src/**/*.spec.tsx"],
          alias: {
            "@tanstack/react-devtools": path.resolve(
              __dirname,
              "tests/stubs/devtools.tsx",
            ),
            "@tanstack/react-router-devtools": path.resolve(
              __dirname,
              "tests/stubs/devtools.tsx",
            ),
          },
          env: {
            DATABASE_URL: "postgres://ui-tests@localhost:1/never-connected",
          },
        },
      },
    ],
  },
});
