import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId } from "react";
import { potsQuery } from "src/features/pots/queries";
import { addPotFn } from "src/server/functions/pots.fn";
import { useAppForm } from "src/shared/form/form-setup";
import { totalBalanceQuery } from "src/shared/queries/total-balance";
import { Alert, AlertDescription } from "src/shared/ui/alert";
import { Button } from "src/shared/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "src/shared/ui/dialog";
import { z } from "zod";

type Pot = {
  id: string;
  color: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  existingPots: Pot[];
};

const POT_COLOR_PALETTE = [
  "#4fb8b2",
  "#e87d4f",
  "#7d4fe8",
  "#4f9ee8",
  "#e84f7d",
  "#8be84f",
  "#e8c84f",
];

function pickInitialColor(existingPots: Pot[]): string {
  const used = new Set(existingPots.map((p) => p.color));
  return POT_COLOR_PALETTE.find((c) => !used.has(c)) ?? "#e87d4f";
}

const addPotFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  color: z.string().min(1),
});

export function AddPotDialog({ open, onClose, existingPots }: Props) {
  const formId = useId();
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: addPotFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: potsQuery.queryKey });
      qc.invalidateQueries({ queryKey: totalBalanceQuery.queryKey });
      onClose();
    },
  });

  const f = useAppForm({
    defaultValues: {
      name: "",
      color: pickInitialColor(existingPots),
    },
    validators: { onSubmit: addPotFormSchema },
    onSubmit: ({ value }) => {
      mutation.mutate({ data: { name: value.name, color: value.color } });
    },
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset only on open transition
  useEffect(() => {
    if (open) {
      f.reset({
        name: "",
        color: pickInitialColor(existingPots),
      });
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
        <DialogContent className="sm:max-w-xl w-full max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Pot</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 py-2">
            <f.AppField name="name">
              {(field) => (
                <field.InputField label="Name" placeholder="e.g. Vacation" />
              )}
            </f.AppField>

            <f.AppField name="color">
              {(field) => <field.ColorField label="Color" />}
            </f.AppField>

            {mutation.isError && (
              <Alert variant="destructive">
                <AlertDescription>
                  Something went wrong. Please try again.
                </AlertDescription>
              </Alert>
            )}
          </div>

          <DialogFooter>
            <DialogClose
              render={
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              }
            />
            <f.AppForm>
              <f.SubmitButton form={formId} isLoading={mutation.isPending}>
                Add Pot
              </f.SubmitButton>
            </f.AppForm>
          </DialogFooter>
        </DialogContent>
      </form>
    </Dialog>
  );
}
