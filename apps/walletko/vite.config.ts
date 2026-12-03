import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";

import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv } from "vite";

const config = defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  const port = Number(env.PORT ?? 7100);

  return {
    resolve: { tsconfigPaths: true },
    server: { port, strictPort: true },
    preview: { port, strictPort: true },
    plugins: [devtools(), tailwindcss(), tanstackStart(), viteReact(), nitro()],
  };
});

export default config;
