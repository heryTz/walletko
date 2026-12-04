import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { cn } from "src/shared/lib/utils";
import { Button } from "src/shared/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "src/shared/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "src/shared/ui/popover";

export type FacetOption = { value: string; label: string };

type FacetedFilterProps = {
  label: string;
  options: FacetOption[];
  selected: string[];
  onChange: (values: string[]) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
};

export function FacetedFilter({
  label,
  options,
  selected,
  onChange,
  searchable = false,
  searchPlaceholder = "Search…",
  emptyText = "No results found.",
}: FacetedFilterProps) {
  const [search, setSearch] = useState("");

  const selectedSet = new Set(selected);
  const visibleOptions = options.filter((option) =>
    option.label.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const toggle = (value: string) => {
    onChange(
      selectedSet.has(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value],
    );
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) setSearch("");
  };

  return (
    <Popover onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            aria-label={`Filter by ${label.toLowerCase()}`}
            className={cn(
              "cursor-pointer rounded-full bg-card px-3.5 font-normal shadow-xs",
              selected.length > 0 &&
                "border-primary/40 bg-accent text-accent-foreground hover:bg-accent/80 hover:text-accent-foreground",
            )}
          >
            {label}
            {selected.length > 0 && (
              <span className="flex size-4 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground tabular-nums">
                {selected.length}
              </span>
            )}
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </Button>
        }
      />
      <PopoverContent
        align="end"
        sideOffset={6}
        className="w-56 gap-0 overflow-hidden rounded-xl p-0 shadow-lg"
      >
        <Command
          label={`Filter by ${label.toLowerCase()}`}
          shouldFilter={false}
          className="rounded-xl!"
        >
          {searchable && (
            <CommandInput
              placeholder={searchPlaceholder}
              value={search}
              onValueChange={setSearch}
            />
          )}
          <CommandList>
            {visibleOptions.length === 0 && (
              <CommandEmpty className="py-4 text-muted-foreground">
                {emptyText}
              </CommandEmpty>
            )}
            {visibleOptions.length > 0 && (
              <CommandGroup>
                {visibleOptions.map((option) => (
                  <CommandItem
                    key={option.value}
                    value={option.value}
                    data-checked={selectedSet.has(option.value)}
                    onSelect={() => toggle(option.value)}
                    className="cursor-pointer rounded-lg data-[checked=true]:font-medium"
                  >
                    <span className="truncate">{option.label}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
          {selected.length > 0 && (
            <>
              <CommandSeparator />
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => onChange([])}
                className="m-1 cursor-pointer justify-center rounded-lg text-muted-foreground"
              >
                Clear {label.toLowerCase()}
              </Button>
            </>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
