import { Link } from "@tanstack/react-router";
import { ArchiveIcon, PencilIcon } from "lucide-react";
import { ALLOCATION_RULES_SECTION_ID } from "src/features/pots/components/allocation-rules-section";
import { useFormatDate } from "src/shared/hooks/use-format-date";
import { DataListRow } from "src/shared/ui/data-list";
import { DropdownMenuItem } from "src/shared/ui/dropdown-menu";
import { Money } from "src/shared/ui/money";
import { RowActions } from "src/shared/ui/row-actions";

export type PotListItem = {
  id: string;
  name: string;
  balance: number;
  color: string;
  isDefault: boolean;
  createdAt: Date | string;
};

type PotRowProps = {
  pot: PotListItem;
  getsNothing: boolean;
  onEdit: (pot: PotListItem) => void;
  onArchive: (pot: PotListItem) => void;
};

export function PotRow({ pot, getsNothing, onEdit, onArchive }: PotRowProps) {
  const formatDate = useFormatDate();

  return (
    <DataListRow data-testid={`pot-row-${pot.id}`}>
      <span
        className="size-3 shrink-0 rounded-full"
        style={{ backgroundColor: pot.color }}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{pot.name}</p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {formatDate(pot.createdAt)}
        </p>
        {getsNothing && (
          <Link
            to="/pots"
            hash={ALLOCATION_RULES_SECTION_ID}
            className="text-xs text-warning underline-offset-4 hover:underline"
          >
            Gets nothing yet, add it to a rule
          </Link>
        )}
      </div>
      <Money
        value={pot.balance}
        className="w-24 text-right text-sm font-medium"
      />
      <RowActions label={`Actions for ${pot.name}`}>
        <DropdownMenuItem
          className="cursor-pointer gap-2"
          onClick={() => onEdit(pot)}
        >
          <PencilIcon className="size-4" />
          Edit
        </DropdownMenuItem>
        {!pot.isDefault && (
          <DropdownMenuItem
            className="cursor-pointer gap-2"
            variant="destructive"
            onClick={() => onArchive(pot)}
          >
            <ArchiveIcon className="size-4" />
            Archive
          </DropdownMenuItem>
        )}
      </RowActions>
    </DataListRow>
  );
}
