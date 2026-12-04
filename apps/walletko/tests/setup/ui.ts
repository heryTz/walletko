import "@testing-library/jest-dom/vitest";
import fs from "node:fs";
import path from "node:path";
import { cleanup } from "@testing-library/react";

const SERVER_FUNCTIONS_DIR = path.join(process.cwd(), "src/server/functions");

const exportedNames = (file: string) =>
  [
    ...fs
      .readFileSync(path.join(SERVER_FUNCTIONS_DIR, file), "utf-8")
      .matchAll(/^export const (\w+)/gm),
  ].map(([, name]) => name);

for (const file of fs.readdirSync(SERVER_FUNCTIONS_DIR)) {
  if (!file.endsWith(".fn.ts")) continue;
  const names = exportedNames(file);
  vi.doMock(`src/server/functions/${file.replace(/\.ts$/, "")}`, () =>
    Object.fromEntries(
      names.map((name) => [
        name,
        vi.fn(() =>
          Promise.reject(new Error(`Server function ${name} is not stubbed`)),
        ),
      ]),
    ),
  );
}

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }),
});

window.scrollTo = () => {};
Element.prototype.scrollIntoView ??= () => {};

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(() => {
  cleanup();
  localStorage.clear();
});
