import type { AllocationRuleDTO } from "src/server/contracts/allocation-rule";
import { useFormatCurrency } from "src/shared/hooks/use-format-currency";

type NamedPot = { id: string; name: string };

export function useDescribeRule(pots: NamedPot[]) {
  const { formatFromCent } = useFormatCurrency();
  const nameOf = (potId: string) =>
    pots.find((p) => p.id === potId)?.name ?? "Unknown pot";

  return (rule: AllocationRuleDTO) => {
    if (rule.kind === "fixed") {
      return rule.pours
        .map((p) => `${formatFromCent(p.value)} ${nameOf(p.potId)}`)
        .join(", then ");
    }
    const parts = rule.pours.map((p) => `${p.value}% ${nameOf(p.potId)}`);
    const passesOn = 100 - rule.pours.reduce((s, p) => s + p.value, 0);
    if (passesOn > 0) parts.push(`${passesOn}% passes on`);
    return parts.join(", ");
  };
}
