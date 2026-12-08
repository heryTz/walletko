import { queryOptions } from "@tanstack/react-query";
import {
  listAllocationRulesFn,
  testAllocationCriteriaFn,
} from "src/server/functions/allocation-rules.fn";
import { listPotsFn } from "src/server/functions/pots.fn";

export const potKeys = {
  all: ["pots"] as const,
  list: () => [...potKeys.all] as const,
  rules: () => [...potKeys.all, "allocation-rules"] as const,
  criteriaTest: (input: CriteriaTestInput) =>
    [...potKeys.rules(), "criteria-test", input] as const,
};

export type CriteriaTestInput = {
  criteria: { nameContains: string; tagIds: string[] };
  sample: { name: string; tagIds: string[] };
};

export const potsQuery = queryOptions({
  queryKey: potKeys.list(),
  queryFn: () => listPotsFn(),
});

export const allocationRulesQuery = queryOptions({
  queryKey: potKeys.rules(),
  queryFn: () => listAllocationRulesFn(),
});

export const criteriaTestQuery = (input: CriteriaTestInput) =>
  queryOptions({
    queryKey: potKeys.criteriaTest(input),
    queryFn: () => testAllocationCriteriaFn({ data: input }),
  });
