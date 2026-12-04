import { QueryClient } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { routeTree } from "src/routeTree.gen";
import { getAppMetaFn } from "src/server/functions/app-meta.fn";
import { getSession } from "src/server/functions/session.fn";

type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;

export const makeSession = (user: Partial<Session["user"]> = {}): Session =>
  ({
    user: {
      id: "user-1",
      name: "Ada Lovelace",
      email: "ada@example.com",
      emailVerified: true,
      image: null,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      ...user,
    },
    session: {
      id: "session-1",
      userId: user.id ?? "user-1",
      token: "token",
      expiresAt: new Date("2099-01-01T00:00:00Z"),
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      ipAddress: null,
      userAgent: null,
    },
  }) as Session;

export const renderRoute = async (
  url: string,
  { session = makeSession() }: { session?: Session | null } = {},
) => {
  vi.mocked(getAppMetaFn).mockResolvedValue({
    version: "test",
    releaseDate: null,
  });
  vi.mocked(getSession).mockResolvedValue(session);

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  await router.load();

  const user = userEvent.setup();
  const result = render(<RouterProvider router={router} />, {
    container: document,
  });
  return { ...result, router, queryClient, user };
};
