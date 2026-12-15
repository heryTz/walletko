import { arrayMove } from "@dnd-kit/sortable";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LockIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { AllocationRuleDialog } from "src/features/pots/components/allocation-rule-dialog";
import {
  SortableItem,
  SortableList,
} from "src/features/pots/components/sortable-list";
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
    onMutate: async ({ data }) => {
      await qc.cancelQueries({
        queryKey: allocationRulesQuery.queryKey,
        exact: true,
      });
      const previous = qc.getQueryData(allocationRulesQuery.queryKey);
      qc.setQueryData(allocationRulesQuery.queryKey, (current) =>
        current
          ? data.ruleIds.flatMap((id) => current.filter((r) => r.id === id))
          : current,
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        qc.setQueryData(allocationRulesQuery.queryKey, context.previous);
      }
    },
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
    const ids = arrayMove(
      rules.map((r) => r.id),
      from,
      to,
    );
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
          <SortableList
            items={rules.map((rule, i) => ({
              id: rule.id,
              label: `rule ${i + 1}`,
            }))}
            onReorder={moveRule}
          >
            <div role="none" className="divide-y divide-border/60">
              {rules.map((rule, i) => (
                <SortableItem
                  key={rule.id}
                  id={rule.id}
                  label={`rule ${i + 1}`}
                  render={<DataListRow role="listitem" />}
                  className="bg-card pl-2"
                >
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
                      variant="destructive"
                      onClick={() => setDeleting(rule)}
                    >
                      <Trash2Icon className="size-4" />
                      Delete
                    </DropdownMenuItem>
                  </RowActions>
                </SortableItem>
              ))}
            </div>
          </SortableList>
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
