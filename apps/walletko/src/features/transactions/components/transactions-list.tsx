import { useSuspenseQuery } from "@tanstack/react-query";
import { TransactionRow } from "src/features/transactions/components/transaction-row";
import {
  type TransactionFilters,
  transactionsQuery,
} from "src/features/transactions/queries";
import type { TransactionDTO } from "src/server/contracts/transaction";
import { Button } from "src/shared/ui/button";
import { DataList, DataListHead } from "src/shared/ui/data-list";
import { EmptyState } from "src/shared/ui/empty-state";
import { Pagination } from "src/shared/ui/pagination";

export function TransactionsList({
  filters,
  hasActiveFilters,
  onClearFilters,
  onPageChange,
  onEdit,
  onCancel,
}: {
  filters: TransactionFilters;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  onPageChange: (page: number) => void;
  onEdit: (tx: TransactionDTO) => void;
  onCancel: (tx: TransactionDTO) => void;
}) {
  const {
    data: { items, totalPages },
  } = useSuspenseQuery(transactionsQuery(filters));

  if (items.length === 0) {
    return hasActiveFilters ? (
      <EmptyState>
        <div className="flex flex-col items-center gap-3">
          <span>No transactions match your filters.</span>
          <Button
            variant="outline"
            size="sm"
            onClick={onClearFilters}
            className="cursor-pointer"
          >
            Clear filters
          </Button>
        </div>
      </EmptyState>
    ) : (
      <EmptyState>No transactions yet. Use Add to get started.</EmptyState>
    );
  }

  return (
    <>
      <DataList
        header={
          <>
            <div className="size-8 shrink-0" />
            <DataListHead className="flex-1">Description</DataListHead>
            <DataListHead className="w-16 text-right">Date</DataListHead>
            <DataListHead className="w-24 text-right">Amount</DataListHead>
            <div className="size-8 shrink-0" />
          </>
        }
      >
        {items.map((tx) => (
          <TransactionRow
            key={tx.id}
            tx={tx}
            nameQuery={filters.name}
            onEdit={() => onEdit(tx)}
            onDelete={() => onCancel(tx)}
          />
        ))}
      </DataList>

      <Pagination
        page={filters.page}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
    </>
  );
}
