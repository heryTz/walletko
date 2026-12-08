import type {
  AllocationCriteriaDTO,
  AllocationRuleDTO,
} from "src/server/contracts/allocation-rule";
import { useFormatCurrency } from "src/shared/hooks/use-format-currency";

type Named = { id: string; name: string };

export function useDescribeRule(pots: Named[], tags: Named[]) {
  const { formatFromCent } = useFormatCurrency();
  const potName = (potId: string) =>
    pots.find((p) => p.id === potId)?.name ?? "Unknown pot";
  const tagName = (tagId: string) =>
    tags.find((t) => t.id === tagId)?.name ?? "Unknown tag";

  const describeCriteria = ({
    nameContains,
    tagIds,
  }: AllocationCriteriaDTO) => {
    const tagged = tagIds.map(tagName).join(" or ");
    if (nameContains && tagged) {
      return `Name contains "${nameContains}" and tagged ${tagged}`;
    }
    if (nameContains) return `Name contains "${nameContains}"`;
    if (tagged) return `Tagged ${tagged}`;
    return "Every income";
  };

  const describePours = (rule: AllocationRuleDTO) => {
    if (rule.kind === "fixed") {
      return rule.pours
        .map((p) => `${formatFromCent(p.value)} ${potName(p.potId)}`)
        .join(", then ");
    }
    const parts = rule.pours.map((p) => `${p.value}% ${potName(p.potId)}`);
    const passesOn = 100 - rule.pours.reduce((s, p) => s + p.value, 0);
    if (passesOn > 0) parts.push(`${passesOn}% passes on`);
    return parts.join(", ");
  };

  const describeRule = (rule: AllocationRuleDTO) =>
    `${describeCriteria(rule.criteria)}: ${describePours(rule)}`;

  return { describeCriteria, describePours, describeRule };
}
