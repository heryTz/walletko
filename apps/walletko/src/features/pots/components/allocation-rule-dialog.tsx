import { formOptions } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRightIcon, LockIcon, XIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { CriteriaTester } from "src/features/pots/components/criteria-tester";
import { PotPicker } from "src/features/pots/components/pot-picker";
import {
  SortableItem,
  SortableList,
} from "src/features/pots/components/sortable-list";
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
import { INVALID_AMOUNT } from "src/shared/form/amount-schema";
import { useAppForm } from "src/shared/form/form-setup";
import { useFormatError } from "src/shared/lib/use-format-error";
import { cn } from "src/shared/lib/utils";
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
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "src/shared/ui/input-group";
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
          amount: z.number().or(z.nan()),
        }),
      )
      .min(1, "Add at least one pot."),
  })
  .refine(
    (d) =>
      d.kind === "fixed" ||
      d.pours.reduce((s, p) => s + p.percentage, 0) <= 100,
    { message: "Percentages cannot total more than 100%.", path: ["pours"] },
  )
  .superRefine((d, ctx) => {
    if (d.kind !== "fixed") return;
    d.pours.forEach((pour, i) => {
      if (Number.isSafeInteger(pour.amount) && pour.amount >= 0) return;
      ctx.addIssue({
        code: "custom",
        message: INVALID_AMOUNT,
        path: ["pours", i, "amount"],
      });
    });
  });

const toPercentage = (draft: string) =>
  draft === "" ? 0 : Math.min(100, Math.max(0, Math.round(Number(draft))));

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
    amount: rule?.kind === "fixed" ? pour.value : 0,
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

export function AllocationRuleDialog({
  open,
  onClose,
  pots,
  tags,
  rule,
}: Props) {
  const formId = useId();
  const testerId = useId();
  const [testerOpen, setTesterOpen] = useState(false);
  const reorderingRef = useRef(false);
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
      setTesterOpen(false);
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
    <Dialog
      open={open}
      onOpenChange={(v, details) => {
        if (v) return;
        if (details.reason === "escape-key" && reorderingRef.current) {
          details.cancel();
          return;
        }
        onClose();
      }}
    >
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          f.handleSubmit();
        }}
      >
        <DialogContent
          className="flex max-h-[90vh] w-full flex-col sm:max-w-xl"
          onKeyDown={(event) => {
            if (reorderingRef.current) event.preventBaseUIHandler();
          }}
        >
          <DialogHeader>
            <DialogTitle>{rule ? "Edit rule" : "Add rule"}</DialogTitle>
            <DialogDescription>
              Incomes matching the name and tags go into these pots. Leave both
              empty to match every income.
            </DialogDescription>
          </DialogHeader>

          <div className="-mx-4 min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-1">
            <div className="space-y-3">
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
              <div className="space-y-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="-ml-2.5 text-muted-foreground"
                  aria-expanded={testerOpen}
                  aria-controls={testerId}
                  onClick={() => setTesterOpen((o) => !o)}
                >
                  <ChevronRightIcon
                    className={cn(
                      "transition-transform",
                      testerOpen && "rotate-90",
                    )}
                  />
                  Test with an income
                </Button>
                {testerOpen && (
                  <f.Subscribe
                    selector={(s) => ({
                      nameContains: s.values.nameContains,
                      criteriaTags: s.values.tags,
                    })}
                  >
                    {({ nameContains, criteriaTags }) => (
                      <CriteriaTester
                        id={testerId}
                        criteria={{
                          nameContains,
                          tagIds: criteriaTags.map((t) => t.value),
                        }}
                        tagOptions={tagOptions}
                      />
                    )}
                  </f.Subscribe>
                )}
              </div>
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

                    return (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Label>Pots</Label>
                          <f.AppField name="kind">
                            {(kindField) => (
                              <ToggleGroup
                                variant="outline"
                                size="sm"
                                aria-label="Pour"
                                value={[kindField.state.value]}
                                onValueChange={(value) => {
                                  const [next] = value as AllocationRuleKind[];
                                  if (next) kindField.handleChange(next);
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
                        </div>
                        <SortableList
                          items={pours.map((p) => ({
                            id: p.potId,
                            label: p.name,
                          }))}
                          onReorder={(from, to) => field.moveValue(from, to)}
                          onDraggingChange={(dragging) => {
                            reorderingRef.current = dragging;
                          }}
                        >
                          <ul aria-label="Pours" className="space-y-2">
                            {pours.map((pour, i) => (
                              <SortableItem
                                key={pour.potId}
                                id={pour.potId}
                                label={pour.name}
                                className="gap-2 rounded-md bg-popover"
                              >
                                <span
                                  className="size-3 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor: colorOf(pour.potId),
                                  }}
                                />
                                <span className="min-w-0 flex-1 truncate text-sm">
                                  {pour.name}
                                </span>
                                {kind === "fixed" ? (
                                  <div className="w-36 shrink-0">
                                    <f.AppField name={`pours[${i}].amount`}>
                                      {(amountField) => (
                                        <amountField.AmountField
                                          label={`${pour.name} amount`}
                                          hideLabel
                                          aria-label={`${pour.name} amount`}
                                        />
                                      )}
                                    </f.AppField>
                                  </div>
                                ) : (
                                  <div className="w-24 shrink-0">
                                    <f.AppField name={`pours[${i}].percentage`}>
                                      {(percentField) => (
                                        <InputGroup>
                                          <InputGroupInput
                                            type="number"
                                            inputMode="numeric"
                                            min={0}
                                            max={100}
                                            step={1}
                                            placeholder="0"
                                            aria-label={`${pour.name} percentage`}
                                            className="text-right tabular-nums"
                                            value={
                                              percentField.state.value === 0
                                                ? ""
                                                : percentField.state.value
                                            }
                                            onChange={(e) =>
                                              percentField.handleChange(
                                                toPercentage(e.target.value),
                                              )
                                            }
                                            onBlur={percentField.handleBlur}
                                          />
                                          <InputGroupAddon align="inline-end">
                                            %
                                          </InputGroupAddon>
                                        </InputGroup>
                                      )}
                                    </f.AppField>
                                  </div>
                                )}
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Remove ${pour.name}`}
                                  onClick={() => field.removeValue(i)}
                                >
                                  <XIcon />
                                </Button>
                              </SortableItem>
                            ))}
                          </ul>
                        </SortableList>
                        {pours.length > 0 && (
                          <f.Subscribe selector={(s) => s.values.pours}>
                            {(current) => {
                              const passesOn =
                                100 -
                                current.reduce((s, p) => s + p.percentage, 0);
                              const over =
                                kind === "percentage" && passesOn < 0;
                              return (
                                <div
                                  role="status"
                                  aria-label="Passes on to the next rule"
                                  className={cn(
                                    "flex items-center gap-2 text-sm",
                                    over
                                      ? "text-destructive"
                                      : "text-muted-foreground",
                                  )}
                                >
                                  <span className="flex size-7 shrink-0 items-center justify-center">
                                    <LockIcon className="size-4" />
                                  </span>
                                  <span
                                    className="size-3 shrink-0 rounded-full"
                                    style={{
                                      backgroundColor: PASSES_ON_COLOR,
                                    }}
                                  />
                                  <span className="min-w-0 flex-1 truncate">
                                    Passes on
                                  </span>
                                  <span className="pr-9 tabular-nums">
                                    {kind === "fixed"
                                      ? "The rest"
                                      : over
                                        ? `Over by ${-passesOn}%`
                                        : `${passesOn}%`}
                                  </span>
                                </div>
                              );
                            }}
                          </f.Subscribe>
                        )}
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
                          onSplitEvenly={splitAcrossAllPots}
                        />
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
