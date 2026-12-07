import { queryOptions } from "@tanstack/react-query";
import { listAllocationRulesFn } from "src/server/functions/allocation-rules.fn";
import { listPotsFn } from "src/server/functions/pots.fn";

export const potKeys = {
  all: ["pots"] as const,
  list: () => [...potKeys.all] as const,
  rules: () => [...potKeys.all, "allocation-rules"] as const,
};

export const potsQuery = queryOptions({
  queryKey: potKeys.list(),
  queryFn: () => listPotsFn(),
});

export const allocationRulesQuery = queryOptions({
  queryKey: potKeys.rules(),
  queryFn: () => listAllocationRulesFn(),
});
