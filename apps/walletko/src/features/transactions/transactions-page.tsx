import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, PlusIcon, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { tagsQuery } from "src/features/tags/queries";
import { AddExpenseDialog } from "src/features/transactions/components/add-expense-dialog";
import { AddIncomeDialog } from "src/features/transactions/components/add-income-dialog";
import { CancelExpenseDialog } from "src/features/transactions/components/cancel-expense-dialog";
import { CancelIncomeDialog } from "src/features/transactions/components/cancel-income-dialog";
import { EditExpenseDialog } from "src/features/transactions/components/edit-expense-dialog";
import { EditIncomeDialog } from "src/features/transactions/components/edit-income-dialog";
import { FacetedFilter } from "src/features/transactions/components/faceted-filter";
import { QueryBoundary } from "src/features/transactions/components/query-boundary";
import { TransactionsList } from "src/features/transactions/components/transactions-list";
import { TransactionsListSkeleton } from "src/features/transactions/components/transactions-list-skeleton";
import { transactionsQuery } from "src/features/transactions/queries";
import { useDebouncedValue } from "src/shared/hooks/use-debounced-value";
import { PageContent, PageHeader } from "src/shared/layout/page";
import { Button } from "src/shared/ui/button";
import { FilterChip } from "src/shared/ui/filter-chip";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "src/shared/ui/input-group";
import { PageActions } from "src/shared/ui/page-actions";
import { Skeleton } from "src/shared/ui/skeleton";

const routeApi = getRouteApi("/_authenticated/transactions");

const TYPE_LABELS: Record<string, string> = {
  income: "Income",
  expense: "Expense",
  canceled_income: "Cancelled",
  income_cancellation: "Cancellations",
};

const STATUS_OPTIONS = Object.entries(TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export function TransactionsPage() {
  const search = routeApi.useSearch();
  const navigate = routeApi.useNavigate();

  const [addIncomeOpen, setAddIncomeOpen] = useState(false);
  const [editIncomeId, setEditIncomeId] = useState<string | null>(null);
  const [addExpenseOpen, setAddExpenseOpen] = useState(false);
  const [editExpenseId, setEditExpenseId] = useState<string | null>(null);
  const [cancelIncome, setCancelIncome] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [cancelExpense, setCancelExpense] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const { types, name: nameQuery, tagIds: selectedTagIds, page } = search;

  const filters = {
    types,
    name: nameQuery,
    tagIds: selectedTagIds,
    page,
  };
  const { data: transactionsResult } = useQuery(transactionsQuery(filters));
  const { data: tagSuggestions } = useSuspenseQuery(tagsQuery);

  const [nameInput, setNameInput] = useState(nameQuery);
  const debouncedName = useDebouncedValue(nameInput, 300);

  useEffect(() => {
    if (debouncedName === nameInput && debouncedName !== nameQuery) {
      navigate({
        search: (prev) => ({ ...prev, name: debouncedName, page: 1 }),
        replace: true,
      });
    }
  }, [debouncedName, nameInput, nameQuery, navigate]);

  useEffect(() => {
    setNameInput(nameQuery);
  }, [nameQuery]);

  const selectedTags = selectedTagIds
    .map((id) => tagSuggestions.find((tag) => tag.id === id))
    .filter((tag): tag is (typeof tagSuggestions)[number] => Boolean(tag));

  const hasActiveFilters =
    types.length > 0 || selectedTagIds.length > 0 || nameQuery !== "";

  const tagOptions = tagSuggestions.map((tag) => ({
    value: tag.id,
    label: tag.name,
  }));

  const handleTagsChange = (values: string[]) => {
    navigate({ search: (prev) => ({ ...prev, tagIds: values, page: 1 }) });
  };

  const handleTypeChange = (values: string[]) => {
    navigate({ search: (prev) => ({ ...prev, types: values, page: 1 }) });
  };

  const clearAllFilters = () => {
    setNameInput("");
    navigate({
      search: () => ({ types: [], name: "", tagIds: [], page: 1 }),
    });
  };

  return (
    <PageContent>
      <PageHeader
        title="Transactions"
        action={
          <PageActions
            primary={{
              key: "add",
              label: "Add",
              icon: <PlusIcon className="size-4" />,
              onClick: () => {},
              items: [
                {
                  key: "income",
                  label: "Income",
                  icon: <ArrowDownLeft className="size-4" />,
                  onClick: () => setAddIncomeOpen(true),
                },
                {
                  key: "expense",
                  label: "Expense",
                  icon: <ArrowUpRight className="size-4" />,
                  onClick: () => setAddExpenseOpen(true),
                },
              ],
            }}
          />
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <InputGroup className="h-9 w-full rounded-full bg-card shadow-xs sm:max-w-sm">
          <InputGroupAddon className="pl-3.5">
            <Search className="size-4 text-muted-foreground" />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Search transactions…"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            aria-label="Search transactions by name"
          />
          {nameInput && (
            <InputGroupAddon align="inline-end" className="pr-2">
              <InputGroupButton
                size="icon-xs"
                aria-label="Clear search"
                onClick={() => setNameInput("")}
                className="cursor-pointer rounded-full"
              >
                <X />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>

        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <FacetedFilter
            label="Status"
            options={STATUS_OPTIONS}
            selected={types}
            onChange={handleTypeChange}
          />
          <FacetedFilter
            label="Tags"
            options={tagOptions}
            selected={selectedTagIds}
            onChange={handleTagsChange}
            searchable
            searchPlaceholder="Search tags…"
            emptyText="No tags found."
          />
        </div>
      </div>

      <div className="flex min-h-6 flex-wrap items-center gap-2">
        {nameQuery !== "" && (
          <FilterChip
            prefix="search:"
            label={`“${nameQuery}”`}
            removeLabel="Clear search"
            onRemove={() => {
              setNameInput("");
              navigate({
                search: (prev) => ({ ...prev, name: "", page: 1 }),
              });
            }}
          />
        )}
        {types.length > 0 && (
          <FilterChip
            prefix="status:"
            label={types.map((t) => TYPE_LABELS[t] ?? t).join(", ")}
            removeLabel="Clear status filter"
            onRemove={() => handleTypeChange([])}
          />
        )}
        {selectedTags.length > 0 && (
          <FilterChip
            prefix="tag:"
            label={selectedTags.map((tag) => tag.name).join(", ")}
            removeLabel="Clear tag filter"
            onRemove={() => handleTagsChange([])}
          />
        )}
        {hasActiveFilters && (
          <Button
            variant="link"
            size="xs"
            onClick={clearAllFilters}
            className="h-6 cursor-pointer px-1 text-muted-foreground hover:text-foreground"
          >
            Clear all
          </Button>
        )}
        {transactionsResult ? (
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">
            {transactionsResult.total}{" "}
            {transactionsResult.total === 1 ? "entry" : "entries"}
          </span>
        ) : (
          <Skeleton className="ml-auto h-4 w-16" />
        )}
      </div>

      <QueryBoundary
        key={JSON.stringify(filters)}
        fallback={<TransactionsListSkeleton />}
      >
        <TransactionsList
          filters={filters}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={clearAllFilters}
          onPageChange={(next) =>
            navigate({ search: (prev) => ({ ...prev, page: next }) })
          }
          onEdit={(tx) => {
            if (tx.type === "income") setEditIncomeId(tx.id);
            else if (tx.type === "expense") setEditExpenseId(tx.id);
          }}
          onCancel={(tx) => {
            if (tx.type === "income")
              setCancelIncome({ id: tx.id, name: tx.name });
            else if (tx.type === "expense")
              setCancelExpense({ id: tx.id, name: tx.name });
          }}
        />
      </QueryBoundary>

      <AddIncomeDialog open={addIncomeOpen} onOpenChange={setAddIncomeOpen} />
      <EditIncomeDialog
        incomeId={editIncomeId}
        onOpenChange={(open) => {
          if (!open) setEditIncomeId(null);
        }}
      />
      <AddExpenseDialog
        open={addExpenseOpen}
        onOpenChange={setAddExpenseOpen}
      />
      <EditExpenseDialog
        expenseId={editExpenseId}
        onOpenChange={(open) => {
          if (!open) setEditExpenseId(null);
        }}
      />
      <CancelIncomeDialog
        income={cancelIncome}
        onOpenChange={(open) => {
          if (!open) setCancelIncome(null);
        }}
      />
      <CancelExpenseDialog
        expense={cancelExpense}
        onOpenChange={(open) => {
          if (!open) setCancelExpense(null);
        }}
      />
    </PageContent>
  );
}
