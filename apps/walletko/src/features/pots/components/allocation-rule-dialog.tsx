import { formOptions } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDownIcon, ArrowUpIcon, XIcon } from "lucide-react";
import { useEffect, useId } from "react";
import { CriteriaTester } from "src/features/pots/components/criteria-tester";
import { PotPicker } from "src/features/pots/components/pot-picker";
import { allocationRulesQuery } from "src/features/pots/queries";
import type {
  AllocationRuleDTO,
  AllocationRuleKind,
} from "src/server/contracts/allocation-rule";
import type { PotWithBalanceDTO } from "src/server/contracts/pot";
import {
  addAllocationRuleFn,
  editAllocationRuleFn,
} from "src/server/functions/allocation-rules.fn";
import { AllocationDisc } from "src/shared/components/allocation-disc";
import { AllocationSliders } from "src/shared/components/allocation-sliders";
import { useAppForm } from "src/shared/form/form-setup";
import { useFormatError } from "src/shared/lib/use-format-error";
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
import { Label } from "src/shared/ui/label";
import { ToggleGroup, ToggleGroupItem } from "src/shared/ui/toggle-group";
import { z } from "zod";

type PourDraft = {
  potId: string;
  name: string;
  percentage: number;
  amount: number;
};

type NamedTag = { id: string; name: string };

type Props = {
  open: boolean;
  onClose: () => void;
  pots: PotWithBalanceDTO[];
  tags: NamedTag[];
  rule?: AllocationRuleDTO;
};

const PASSES_ON_ID = "__passes_on__";
const PASSES_ON_COLOR = "var(--chart-inactive)";

const allocationRuleFormSchema = z
  .object({
    nameContains: z.string(),
    tags: z.array(z.object({ value: z.string(), label: z.string() })),
    kind: z.enum(["percentage", "fixed"]),
    pours: z
      .array(
        z.object({
          potId: z.string(),
          name: z.string(),
          percentage: z.number().int().min(0),
          amount: z.number().min(0),
        }),
      )
      .min(1, "Add at least one pot."),
  })
  .refine(
    (d) =>
      d.kind === "fixed" ||
      d.pours.reduce((s, p) => s + p.percentage, 0) <= 100,
    { message: "Percentages cannot total more than 100%.", path: ["pours"] },
  );

const evenSplit = (count: number) =>
  Array.from(
    { length: count },
    (_, i) => Math.floor(100 / count) + (i < 100 % count ? 1 : 0),
  );

const toDrafts = (
  rule: AllocationRuleDTO | undefined,
  pots: PotWithBalanceDTO[],
): PourDraft[] =>
  (rule?.pours ?? []).map((pour) => ({
    potId: pour.potId,
    name: pots.find((p) => p.id === pour.potId)?.name ?? "Unknown pot",
    percentage: rule?.kind === "percentage" ? pour.value : 0,
    amount: rule?.kind === "fixed" ? pour.value / 100 : 0,
  }));

const ruleFormOptions = (
  rule: AllocationRuleDTO | undefined,
  pots: PotWithBalanceDTO[],
  tags: NamedTag[],
) =>
  formOptions({
    defaultValues: {
      nameContains: rule?.criteria.nameContains ?? "",
      tags: (rule?.criteria.tagIds ?? []).map((tagId) => ({
        value: tagId,
        label: tags.find((t) => t.id === tagId)?.name ?? "Unknown tag",
      })),
      kind: (rule?.kind ?? "percentage") as AllocationRuleKind,
      pours: toDrafts(rule, pots),
    },
  });

const move = <T,>(items: T[], from: number, to: number) => {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

export function AllocationRuleDialog({
  open,
  onClose,
  pots,
  tags,
  rule,
}: Props) {
  const formId = useId();
  const qc = useQueryClient();
  const formatError = useFormatError();
  const colorOf = (potId: string) =>
    pots.find((p) => p.id === potId)?.color ?? PASSES_ON_COLOR;
  const tagOptions = tags.map((t) => ({ value: t.id, label: t.name }));

  const mutation = useMutation({
    mutationFn: async (data: {
      criteria: { nameContains: string; tagIds: string[] };
      kind: AllocationRuleKind;
      pours: { potId: string; value: number }[];
    }) => {
      if (rule) {
        await editAllocationRuleFn({ data: { ...data, ruleId: rule.id } });
      } else {
        await addAllocationRuleFn({ data });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: allocationRulesQuery.queryKey });
      onClose();
    },
  });

  const f = useAppForm({
    ...ruleFormOptions(rule, pots, tags),
    validators: { onSubmit: allocationRuleFormSchema },
    onSubmit: ({ value }) => {
      mutation.mutate({
        criteria: {
          nameContains: value.nameContains.trim(),
          tagIds: value.tags.map((t) => t.value),
        },
        kind: value.kind,
        pours: value.pours.map((p) => ({
          potId: p.potId,
          value: value.kind === "percentage" ? p.percentage : p.amount,
        })),
      });
    },
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset only on open transition
  useEffect(() => {
    if (open) {
      f.reset(ruleFormOptions(rule, pots, tags).defaultValues);
      mutation.reset();
    }
  }, [open]);

  const splitAcrossAllPots = () => {
    const percentages = evenSplit(pots.length);
    f.setFieldValue("kind", "percentage");
    f.setFieldValue(
      "pours",
      pots.map((pot, i) => ({
        potId: pot.id,
        name: pot.name,
        percentage: percentages[i],
        amount: 0,
      })),
    );
  };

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
            <DialogTitle>{rule ? "Edit rule" : "Add rule"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 py-2">
            <div className="space-y-3">
              <div className="space-y-1">
                <Label>Applies to</Label>
                <p className="text-sm text-muted-foreground">
                  Incomes whose name contains the text and that have any of the
                  tags. Leave both empty to apply it to every income.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <f.AppField name="nameContains">
                  {(field) => (
                    <field.InputField
                      label="Name contains"
                      placeholder="e.g. Salary"
                    />
                  )}
                </f.AppField>
                <f.AppField name="tags">
                  {(field) => (
                    <field.ComboboxField
                      label="Has any of these tags"
                      aria-label="Income tags"
                      options={tagOptions}
                      placeholder="Any tags"
                      searchPlaceholder="Search tag…"
                      emptyText="No tags found."
                    />
                  )}
                </f.AppField>
              </div>
              <f.Subscribe
                selector={(s) => ({
                  nameContains: s.values.nameContains,
                  criteriaTags: s.values.tags,
                })}
              >
                {({ nameContains, criteriaTags }) => (
                  <CriteriaTester
                    criteria={{
                      nameContains,
                      tagIds: criteriaTags.map((t) => t.value),
                    }}
                    tagOptions={tagOptions}
                  />
                )}
              </f.Subscribe>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <f.AppField name="kind">
                {(field) => (
                  <ToggleGroup
                    variant="outline"
                    aria-label="Pour"
                    value={[field.state.value]}
                    onValueChange={(value) => {
                      const [kind] = value as AllocationRuleKind[];
                      if (kind) field.handleChange(kind);
                    }}
                  >
                    <ToggleGroupItem value="percentage">
                      Percentages
                    </ToggleGroupItem>
                    <ToggleGroupItem value="fixed">
                      Fixed amounts
                    </ToggleGroupItem>
                  </ToggleGroup>
                )}
              </f.AppField>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={splitAcrossAllPots}
              >
                Split across all pots
              </Button>
            </div>

            <f.Subscribe selector={(s) => s.values.kind}>
              {(kind) => (
                <f.AppField name="pours" mode="array">
                  {(field) => {
                    const pours = field.state.value;
                    const error = field.state.meta.isValid
                      ? undefined
                      : formatError(field.state.meta.errors);
                    const available = pots.filter(
                      (pot) => !pours.some((p) => p.potId === pot.id),
                    );
                    const passesOn =
                      100 - pours.reduce((s, p) => s + p.percentage, 0);
                    const sliderEntries = [
                      ...pours.map((p) => ({
                        id: p.potId,
                        name: p.name,
                        percentage: p.percentage,
                      })),
                      {
                        id: PASSES_ON_ID,
                        name: "Passes on",
                        percentage: passesOn,
                      },
                    ];
                    const sliderColors = sliderEntries.map((s) =>
                      colorOf(s.id),
                    );
                    const handleSlidersChange = (
                      updated: { id: string; percentage: number }[],
                    ) =>
                      field.handleChange(
                        pours.map((p) => ({
                          ...p,
                          percentage:
                            updated.find((u) => u.id === p.potId)?.percentage ??
                            p.percentage,
                        })),
                      );

                    return (
                      <div className="space-y-3">
                        <Label>Pots</Label>
                        <ul aria-label="Pours" className="space-y-2">
                          {pours.map((pour, i) => (
                            <li
                              key={pour.potId}
                              className="flex items-center gap-2"
                            >
                              <span
                                className="size-3 shrink-0 rounded-full"
                                style={{
                                  backgroundColor: colorOf(pour.potId),
                                }}
                              />
                              {kind === "fixed" ? (
                                <div className="flex-1">
                                  <f.AppField name={`pours[${i}].amount`}>
                                    {(amountField) => (
                                      <amountField.AmountField
                                        label={pour.name}
                                      />
                                    )}
                                  </f.AppField>
                                </div>
                              ) : (
                                <span className="flex-1 truncate text-sm">
                                  {pour.name}
                                </span>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Move ${pour.name} up`}
                                disabled={i === 0}
                                onClick={() =>
                                  field.handleChange(move(pours, i, i - 1))
                                }
                              >
                                <ArrowUpIcon />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Move ${pour.name} down`}
                                disabled={i === pours.length - 1}
                                onClick={() =>
                                  field.handleChange(move(pours, i, i + 1))
                                }
                              >
                                <ArrowDownIcon />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Remove ${pour.name}`}
                                onClick={() => field.removeValue(i)}
                              >
                                <XIcon />
                              </Button>
                            </li>
                          ))}
                        </ul>
                        <PotPicker
                          options={available}
                          onSelect={(pot) =>
                            field.pushValue({
                              potId: pot.id,
                              name: pot.name,
                              percentage: 0,
                              amount: 0,
                            })
                          }
                        />
                        {kind === "percentage" && pours.length > 0 && (
                          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                            <AllocationDisc
                              pots={sliderEntries}
                              colors={sliderColors}
                              onChange={handleSlidersChange}
                            />
                            <div className="w-full flex-1">
                              <AllocationSliders
                                pots={sliderEntries}
                                colors={sliderColors}
                                onChange={handleSlidersChange}
                              />
                            </div>
                          </div>
                        )}
                        {error && (
                          <p className="text-sm text-destructive" role="alert">
                            {error}
                          </p>
                        )}
                      </div>
                    );
                  }}
                </f.AppField>
              )}
            </f.Subscribe>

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
                Save rule
              </f.SubmitButton>
            </f.AppForm>
          </DialogFooter>
        </DialogContent>
      </form>
    </Dialog>
  );
}
