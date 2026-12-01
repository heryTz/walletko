import type { Mocked } from "vitest";

export const mockPort = <T extends object>(): Mocked<T> => {
  const fns = new Map<PropertyKey, ReturnType<typeof vi.fn>>();
  return new Proxy({} as Mocked<T>, {
    get: (_, key) => {
      if (key === "then") return undefined;
      let fn = fns.get(key);
      if (!fn) {
        fn = vi.fn();
        fns.set(key, fn);
      }
      return fn;
    },
  });
};
