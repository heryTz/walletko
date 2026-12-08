import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { allocationRulesQuery, potsQuery } from "src/features/pots/queries";
import { tagKeys, tagsQuery } from "src/features/tags/queries";
import type { AllocationRuleDTO } from "src/server/contracts/allocation-rule";
import { deleteTagFn } from "src/server/functions/tags.fn";
import { useDescribeRule } from "src/shared/hooks/use-describe-rule";
import { Alert, AlertDescription } from "src/shared/ui/alert";
import { Badge } from "src/shared/ui/badge";
import { Button } from "src/shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "src/shared/ui/dialog";
import { Spinner } from "src/shared/ui/spinner";

type Props = {
  open: boolean;
  onClose: () => void;
  tag: { id: string; name: string };
};

const isLeftMatchingEveryIncome = (rule: AllocationRuleDTO, tagId: string) =>
  !rule.criteria.nameContains &&
  rule.criteria.tagIds.every((id) => id === tagId);

export function DeleteTagDialog({ open, onClose, tag }: Props) {
  const qc = useQueryClient();
  const rules = useQuery(allocationRulesQuery);
  const pots = useQuery(potsQuery);
  const tags = useQuery(tagsQuery);
  const { describeRule } = useDescribeRule(pots.data ?? [], tags.data ?? []);
  const isLoading = rules.isLoading || pots.isLoading || tags.isLoading;
  const loadFailed = rules.isError || pots.isError || tags.isError;

  const rulesUsingTag = (rules.data ?? []).flatMap((rule, i) =>
    rule.criteria.tagIds.includes(tag.id) ? [{ rule, position: i + 1 }] : [],
  );

  const mutation = useMutation({
    mutationFn: () => deleteTagFn({ data: { id: tag.id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: tagKeys.all });
      qc.invalidateQueries({ queryKey: allocationRulesQuery.queryKey });
      onClose();
    },
  });

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete tag</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete <strong>{tag.name}</strong>? This
            action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        {isLoading && <Spinner />}
        {rulesUsingTag.length > 0 && (
          <Alert>
            <AlertDescription>
              <p>
                {tag.name} is used in these allocation rules. It will be removed
                from their criteria. Rules left with no criteria are deleted, so
                they never start matching every income.
              </p>
              <ul
                aria-label="Rules using this tag"
                className="mt-2 list-disc space-y-1 pl-4"
              >
                {rulesUsingTag.map(({ rule, position }) => (
                  <li key={rule.id}>
                    Rule {position}: {describeRule(rule)}
                    {isLeftMatchingEveryIncome(rule, tag.id) && (
                      <Badge variant="destructive" className="ml-2">
                        Will be deleted
                      </Badge>
                    )}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
        {(mutation.isError || loadFailed) && (
          <Alert variant="destructive">
            <AlertDescription>
              Something went wrong. Please try again.
            </AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || isLoading || loadFailed}
          >
            {mutation.isPending ? "Deleting…" : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
