export type AllocationRuleKind = "percentage" | "fixed";

export type AllocationCriteriaDTO = {
  nameContains: string | null;
  tagIds: string[];
};

export type AllocationRuleDTO = {
  id: string;
  criteria: AllocationCriteriaDTO;
  kind: AllocationRuleKind;
  pours: { potId: string; value: number }[];
};
