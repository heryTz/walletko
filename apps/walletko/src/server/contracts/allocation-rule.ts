export type AllocationRuleKind = "percentage" | "fixed";

export type AllocationRuleDTO = {
  id: string;
  kind: AllocationRuleKind;
  pours: { potId: string; value: number }[];
};
