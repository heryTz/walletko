import { Plus } from "lucide-react";
import { useState } from "react";
import type { PotWithBalanceDTO } from "src/server/contracts/pot";
import { Button } from "src/shared/ui/button";
import {
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "src/shared/ui/command";
import { Money } from "src/shared/ui/money";
import { Popover, PopoverContent, PopoverTrigger } from "src/shared/ui/popover";

type PotPickerProps = {
  options: PotWithBalanceDTO[];
  onSelect: (pot: PotWithBalanceDTO) => void;
  onSplitEvenly?: () => void;
};

export function PotPicker({
  options,
  onSelect,
  onSplitEvenly,
}: PotPickerProps) {
  const [open, setOpen] = useState(false);

  if (options.length === 0) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button type="button" variant="outline" size="sm">
            <Plus />
            Add pot
          </Button>
        }
      />
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandList>
            {onSplitEvenly && (
              <>
                <CommandGroup>
                  <CommandItem
                    onSelect={() => {
                      onSplitEvenly();
                      setOpen(false);
                    }}
                    className="cursor-pointer"
                  >
                    Split evenly across all pots
                  </CommandItem>
                </CommandGroup>
                <CommandSeparator />
              </>
            )}
            <CommandGroup>
              {options.map((pot) => (
                <CommandItem
                  key={pot.id}
                  onSelect={() => {
                    onSelect(pot);
                    setOpen(false);
                  }}
                  className="cursor-pointer"
                >
                  <span className="flex-1 truncate">{pot.name}</span>
                  <Money
                    value={pot.balance}
                    className="text-xs text-muted-foreground ml-2"
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
