import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { AllocationRuleDialog } from "src/features/pots/components/allocation-rule-dialog";
import { allocationRulesQuery } from "src/features/pots/queries";
import type { AllocationRuleDTO } from "src/server/contracts/allocation-rule";
import type { PotWithBalanceDTO } from "src/server/contracts/pot";
import {
  deleteAllocationRuleFn,
  reorderAllocationRulesFn,
} from "src/server/functions/allocation-rules.fn";
import { useDescribeRule } from "src/shared/hooks/use-describe-rule";
import { SectionHeading } from "src/shared/layout/page";
import { Button } from "src/shared/ui/button";
import { ConfirmDeleteDialog } from "src/shared/ui/confirm-delete-dialog";
import { DataList, DataListRow } from "src/shared/ui/data-list";
import { DropdownMenuItem } from "src/shared/ui/dropdown-menu";
import { RowActions } from "src/shared/ui/row-actions";

export const ALLOCATION_RULES_SECTION_ID = "allocation-rules";

type Props = {
  pots: PotWithBalanceDTO[];
  rules: AllocationRuleDTO[];
  tags: { id: string; name: string }[];
};

export function AllocationRulesSection({ pots, rules, tags }: Props) {
  const qc = useQueryClient();
  const { describeCriteria, describePours, describeRule } = useDescribeRule(
    pots,
    tags,
  );
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<AllocationRuleDTO | null>(null);
  const [deleting, setDeleting] = useState<AllocationRuleDTO | null>(null);
  const defaultPot = pots.find((p) => p.isDefault);

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: allocationRulesQuery.queryKey });

  const reorder = useMutation({
    mutationFn: reorderAllocationRulesFn,
    onSettled: invalidate,
  });

  const remove = useMutation({
    mutationFn: deleteAllocationRuleFn,
    onSuccess: () => {
      invalidate();
      setDeleting(null);
    },
  });

  const moveRule = (from: number, to: number) => {
    const ids = rules.map((r) => r.id);
    const [id] = ids.splice(from, 1);
    ids.splice(to, 0, id);
    reorder.mutate({ data: { ruleIds: ids } });
  };

  return (
    <div id={ALLOCATION_RULES_SECTION_ID} className="scroll-mt-4">
      <SectionHeading
        title="Allocation rules"
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => setAdding(true)}
          >
            <PlusIcon className="size-4" />
            Add rule
          </Button>
        }
      >
        <p className="text-sm text-muted-foreground">
          Every income flows through these rules, in order. A rule applies only
          to the incomes matching its criteria.
        </p>
        <DataList role="list" aria-label="Allocation rules">
          {rules.map((rule, i) => (
            <DataListRow key={rule.id} role="listitem">
              <span className="w-6 shrink-0 text-sm text-muted-foreground tabular-nums">
                {i + 1}.
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {describeCriteria(rule.criteria)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {describePours(rule)}
                </p>
              </div>
              <RowActions label={`Actions for rule ${i + 1}`}>
                <DropdownMenuItem
                  className="cursor-pointer gap-2"
                  onClick={() => setEditing(rule)}
                >
                  <PencilIcon className="size-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="cursor-pointer gap-2"
                  disabled={i === 0}
                  onClick={() => moveRule(i, i - 1)}
                >
                  <ArrowUpIcon className="size-4" />
                  Move up
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="cursor-pointer gap-2"
                  disabled={i === rules.length - 1}
                  onClick={() => moveRule(i, i + 1)}
                >
                  <ArrowDownIcon className="size-4" />
                  Move down
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="cursor-pointer gap-2"
                  variant="destructive"
                  onClick={() => setDeleting(rule)}
                >
                  <Trash2Icon className="size-4" />
                  Delete
                </DropdownMenuItem>
              </RowActions>
            </DataListRow>
          ))}
          <DataListRow
            role="listitem"
            aria-disabled="true"
            className="text-muted-foreground hover:bg-transparent"
          >
            <LockIcon className="size-4 shrink-0" />
            <p className="min-w-0 flex-1 text-sm">
              Everything left → {defaultPot?.name ?? "Default pot"}
            </p>
          </DataListRow>
        </DataList>

        <AllocationRuleDialog
          open={adding}
          onClose={() => setAdding(false)}
          pots={pots}
          tags={tags}
        />

        {editing && (
          <AllocationRuleDialog
            open={!!editing}
            onClose={() => setEditing(null)}
            pots={pots}
            tags={tags}
            rule={editing}
          />
        )}

        {deleting && (
          <ConfirmDeleteDialog
            open={!!deleting}
            onClose={() => setDeleting(null)}
            onConfirm={() => remove.mutate({ data: { ruleId: deleting.id } })}
            title="Delete rule"
            items={describeRule(deleting)}
            isLoading={remove.isPending}
            error={
              remove.isError
                ? "Something went wrong. Please try again."
                : undefined
            }
          />
        )}
      </SectionHeading>
    </div>
  );
}
