import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useState } from "react";
import { allocationRulesQuery, potsQuery } from "src/features/pots/queries";
import type { AllocationRuleDTO } from "src/server/contracts/allocation-rule";
import { archivePotFn } from "src/server/functions/pots.fn";
import { useAppForm } from "src/shared/form/form-setup";
import { useDescribeRule } from "src/shared/hooks/use-describe-rule";
import { totalBalanceQuery } from "src/shared/queries/total-balance";
import { Alert, AlertDescription } from "src/shared/ui/alert";
import { Button } from "src/shared/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "src/shared/ui/dialog";
import { Money } from "src/shared/ui/money";
import { Select } from "src/shared/ui/select";
import { z } from "zod";

type Pot = {
  id: string;
  name: string;
  balance: number;
  color: string;
  isDefault: boolean;
};

type Props = {
  open: boolean;
  onClose: () => void;
  pot: Pot;
  remainingPots: Pot[];
  allPots: Pot[];
  rulesUsingPot: AllocationRuleDTO[];
  tags: { id: string; name: string }[];
};

const archivePotFormSchema = z.object({
  toPotId: z.string(),
});

export function ArchivePotDialog({
  open,
  onClose,
  pot,
  remainingPots,
  allPots,
  rulesUsingPot,
  tags,
}: Props) {
  const formId = useId();
  const qc = useQueryClient();
  const { describeRule } = useDescribeRule(allPots, tags);

  const needsTransfer = pot.balance > 0;
  const steps = useMemo(
    () => (needsTransfer ? ["move", "confirm"] : ["confirm"]),
    [needsTransfer],
  );
  const [stepIndex, setStepIndex] = useState(0);
  const step = steps[stepIndex];

  const destinationOptions = remainingPots.map((p) => ({
    value: p.id,
    label: p.name,
  }));

  const mutation = useMutation({
    mutationFn: archivePotFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: potsQuery.queryKey });
      qc.invalidateQueries({ queryKey: allocationRulesQuery.queryKey });
      qc.invalidateQueries({ queryKey: totalBalanceQuery.queryKey });
      onClose();
    },
  });

  const buildDefaults = () => ({ toPotId: "" });

  const f = useAppForm({
    defaultValues: buildDefaults(),
    validators: {
      onSubmit: archivePotFormSchema,
      onChange: archivePotFormSchema,
    },
    onSubmit: ({ value }) => {
      mutation.mutate({
        data: {
          potId: pot.id,
          toPotId: needsTransfer ? value.toPotId : undefined,
        },
      });
    },
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset only on open transition
  useEffect(() => {
    if (open) {
      f.reset(buildDefaults());
      setStepIndex(0);
      mutation.reset();
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          f.handleSubmit();
        }}
      >
        <DialogContent className="max-w-lg flex flex-col max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>Archive {pot.name}</DialogTitle>
            <DialogDescription>
              This action cannot be undone. Your transaction history will be
              preserved.
            </DialogDescription>
          </DialogHeader>

          <div className="-mx-4 max-h-[70dvh] overflow-y-auto px-4 flex-1 space-y-6">
            {step === "move" && (
              <div className="space-y-3">
                <Alert>
                  <AlertDescription>
                    {pot.name} still holds <Money value={pot.balance} />. Choose
                    where to move it before archiving.
                  </AlertDescription>
                </Alert>
                <f.AppField name="toPotId">
                  {(field) => (
                    <Select
                      value={field.state.value}
                      onChange={field.handleChange}
                      options={[
                        { value: "", label: "Select a pot…" },
                        ...destinationOptions,
                      ]}
                      className="w-full"
                    />
                  )}
                </f.AppField>
              </div>
            )}

            {step === "confirm" && (
              <div className="space-y-3">
                {rulesUsingPot.length > 0 && (
                  <Alert>
                    <AlertDescription>
                      <p>
                        {pot.name} is used in these allocation rules. Its pours
                        will be removed and what they took passes on. Rules left
                        with no pot are deleted.
                      </p>
                      <ul
                        aria-label="Rules using this pot"
                        className="mt-2 list-disc pl-4"
                      >
                        {rulesUsingPot.map((rule) => (
                          <li key={rule.id}>{describeRule(rule)}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}
                <p className="text-sm text-muted-foreground">
                  Archive {pot.name}? This cannot be undone.
                </p>
              </div>
            )}

            {mutation.isError && (
              <Alert variant="destructive">
                <AlertDescription>
                  Something went wrong. Please try again.
                </AlertDescription>
              </Alert>
            )}
          </div>

          <DialogFooter>
            {stepIndex > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStepIndex(stepIndex - 1)}
              >
                Back
              </Button>
            ) : (
              <DialogClose
                render={
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                }
              />
            )}

            {step !== "confirm" ? (
              <f.Subscribe selector={(s) => s.values}>
                {(values) => {
                  const canProceed = values.toPotId !== "";
                  return (
                    <Button
                      type="button"
                      disabled={!canProceed}
                      onClick={() => setStepIndex(stepIndex + 1)}
                    >
                      Next
                    </Button>
                  );
                }}
              </f.Subscribe>
            ) : (
              <f.AppForm>
                <f.SubmitButton
                  form={formId}
                  variant="destructive"
                  isLoading={mutation.isPending}
                >
                  Archive Pot
                </f.SubmitButton>
              </f.AppForm>
            )}
          </DialogFooter>
        </DialogContent>
      </form>
    </Dialog>
  );
}
