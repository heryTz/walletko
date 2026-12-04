import { queryOptions } from "@tanstack/react-query";
import { getSession } from "src/server/functions/session.fn";

export const sessionKeys = {
  all: ["session"] as const,
};

export const sessionQuery = queryOptions({
  queryKey: sessionKeys.all,
  queryFn: () => getSession(),
  staleTime: 0,
  gcTime: Number.POSITIVE_INFINITY,
});
