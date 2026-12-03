import { DataList, DataListHead, DataListRow } from "src/shared/ui/data-list";
import { Skeleton } from "src/shared/ui/skeleton";

const ROWS = Array.from({ length: 20 }, (_, i) => `row-${i}`);

export function TransactionsListSkeleton() {
  return (
    <DataList
      role="status"
      aria-label="Loading transactions"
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
      {ROWS.map((key) => (
        <DataListRow key={key}>
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-4 w-20 shrink-0" />
          <div className="size-8 shrink-0" />
        </DataListRow>
      ))}
    </DataList>
  );
}
