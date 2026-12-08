import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CircleCheckIcon, CircleSlashIcon } from "lucide-react";
import { useState } from "react";
import {
  type CriteriaTestInput,
  criteriaTestQuery,
} from "src/features/pots/queries";
import { useDebouncedValue } from "src/shared/hooks/use-debounced-value";
import { Combobox, type ComboboxOption } from "src/shared/ui/combobox";
import { Input } from "src/shared/ui/input";
import { Label } from "src/shared/ui/label";

type Props = {
  criteria: CriteriaTestInput["criteria"];
  tagOptions: ComboboxOption[];
};

export function CriteriaTester({ criteria, tagOptions }: Props) {
  const [name, setName] = useState("");
  const [tags, setTags] = useState<ComboboxOption[]>([]);
  const debounced = useDebouncedValue(
    JSON.stringify({
      criteria,
      sample: { name, tagIds: tags.map((t) => t.value) },
    }),
  );
  const input: CriteriaTestInput = JSON.parse(debounced);
  const hasSample =
    input.sample.name.trim() !== "" || input.sample.tagIds.length > 0;

  const { data, isError } = useQuery({
    ...criteriaTestQuery(input),
    enabled: hasSample,
    placeholderData: keepPreviousData,
  });

  const result = () => {
    if (!hasSample) {
      return (
        <p className="text-sm text-muted-foreground">
          Type an income to see whether this rule applies to it.
        </p>
      );
    }
    if (isError) {
      return (
        <p className="text-sm text-destructive">
          Could not test this income. Please try again.
        </p>
      );
    }
    if (!data) return null;
    return data.matches ? (
      <p className="flex items-center gap-2 text-sm text-income">
        <CircleCheckIcon className="size-4" />
        Matches this rule
      </p>
    ) : (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <CircleSlashIcon className="size-4" />
        Doesn't match this rule, passes on
      </p>
    );
  };

  return (
    <div className="space-y-2 rounded-lg border border-dashed p-3">
      <Label>Test with an income</Label>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          aria-label="Sample income name"
          placeholder="Income name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Combobox
          aria-label="Sample income tags"
          value={tags}
          onChange={setTags}
          options={tagOptions}
          placeholder="Income tags…"
          searchPlaceholder="Search tag…"
          emptyText="No tags found."
        />
      </div>
      <div role="status">{result()}</div>
    </div>
  );
}
