import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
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
    ],
  },
});
