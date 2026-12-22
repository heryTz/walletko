import { screen, waitFor, within } from "@testing-library/react";
import type { PotWithBalanceDTO } from "src/server/contracts/pot";
import type { TransactionDTO } from "src/server/contracts/transaction";
import { payExpenseFn } from "src/server/functions/expense.fn";
import { receiveIncomeFn } from "src/server/functions/income.fn";
import { listPotsFn } from "src/server/functions/pots.fn";
import { listTagsFn } from "src/server/functions/tags.fn";
import {
  listTransactionsFn,
  searchNameSuggestionsFn,
} from "src/server/functions/transactions.fn";
import { renderRoute } from "tests/helpers/render-route";

type ListResult = Awaited<ReturnType<typeof listTransactionsFn>>;

const makeTransaction = (
  overrides: Partial<TransactionDTO> = {},
): TransactionDTO => ({
  id: "tx-1",
  type: "expense",
  name: "Groceries",
  amount: 4200,
  createdAt: new Date("2026-11-20T10:00:00Z"),
  tags: [],
  ...overrides,
});

const makeList = (items: TransactionDTO[]): ListResult => ({
  items,
  total: items.length,
  totalPages: 1,
});

const makePot = (
  overrides: Partial<PotWithBalanceDTO> & { name: string },
): PotWithBalanceDTO => ({
  id: `pot-${overrides.name}`,
  color: "#4fb8b2",
  isDefault: false,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  balance: 0,
  ...overrides,
});

const deferred = <T,>() => {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

describe("transactions page", () => {
  it("shows the filters and a skeleton while the list is loading", async () => {
    vi.mocked(listTagsFn).mockResolvedValue([]);
    vi.mocked(listTransactionsFn).mockReturnValue(new Promise(() => {}));

    await renderRoute("/transactions");

    expect(
      await screen.findByRole("textbox", {
        name: "Search transactions by name",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("status", { name: "Loading transactions" }),
    ).toBeInTheDocument();
  });

  it("shows the skeleton again on a filter change while keeping the filter bar", async () => {
    vi.mocked(listTagsFn).mockResolvedValue([]);
    const rentList = deferred<ListResult>();
    vi.mocked(listTransactionsFn).mockImplementation(((opts: {
      data: { name: string };
    }) =>
      opts.data.name === "rent"
        ? rentList.promise
        : Promise.resolve(
            makeList([makeTransaction({ name: "Groceries" })]),
          )) as unknown as typeof listTransactionsFn);
    const { user } = await renderRoute("/transactions");
    await screen.findByText("Groceries");

    const searchBox = screen.getByRole("textbox", {
      name: "Search transactions by name",
    });
    await user.type(searchBox, "rent");

    expect(
      await screen.findByRole("status", { name: "Loading transactions" }),
    ).toBeInTheDocument();
    expect(searchBox).toHaveValue("rent");

    rentList.resolve(
      makeList([makeTransaction({ id: "tx-2", name: "Rent", type: "income" })]),
    );

    expect(await screen.findByText("Rent")).toBeInTheDocument();
    expect(screen.queryByText("Groceries")).not.toBeInTheDocument();
  });

  it("offers a retry when the list fails to load", async () => {
    vi.mocked(listTagsFn).mockResolvedValue([]);
    vi.mocked(listTransactionsFn).mockRejectedValue(new Error("boom"));
    const { user } = await renderRoute("/transactions");
    const retry = await screen.findByRole("button", { name: "Try again" });
    vi.mocked(listTransactionsFn).mockResolvedValue(
      makeList([makeTransaction({ name: "Groceries" })]),
    );

    await user.click(retry);

    expect(await screen.findByText("Groceries")).toBeInTheDocument();
  });

  it("groups the picked statuses into a single status chip", async () => {
    vi.mocked(listTagsFn).mockResolvedValue([]);
    vi.mocked(listTransactionsFn).mockResolvedValue(makeList([]));
    const { user } = await renderRoute("/transactions");

    await user.click(
      await screen.findByRole("button", { name: "Filter by status" }),
    );
    await user.click(await screen.findByRole("option", { name: "Income" }));
    await user.click(screen.getByRole("option", { name: "Expense" }));

    expect(await screen.findByText("Income, Expense")).toBeInTheDocument();
    expect(screen.getByText("status:")).toBeInTheDocument();
  });

  it("narrows the tag options to the typed text and filters by the picked tag", async () => {
    vi.mocked(listTagsFn).mockResolvedValue([
      { id: "tag-food", name: "Food" },
      { id: "tag-rent", name: "Rent" },
    ]);
    vi.mocked(listTransactionsFn).mockResolvedValue(makeList([]));
    const { user } = await renderRoute("/transactions");

    await user.click(
      await screen.findByRole("button", { name: "Filter by tags" }),
    );
    await user.type(
      await screen.findByRole("combobox", { name: "Filter by tags" }),
      "fo",
    );

    expect(
      screen.queryByRole("option", { name: "Rent" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Food" }));
    expect(await screen.findByText("tag:")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Clear tag filter" }),
    ).toBeInTheDocument();
  });

  it("clears the search along with the other filters on clear all", async () => {
    vi.mocked(listTagsFn).mockResolvedValue([]);
    vi.mocked(listTransactionsFn).mockResolvedValue(makeList([]));
    const { user, router } = await renderRoute("/transactions");
    const searchBox = await screen.findByRole("textbox", {
      name: "Search transactions by name",
    });
    await user.type(searchBox, "rent");
    await screen.findByText("search:");

    await user.click(screen.getByRole("button", { name: "Clear all" }));

    await waitFor(() =>
      expect(router.state.location.search).toMatchObject({ name: "" }),
    );
    expect(searchBox).toHaveValue("");
    expect(screen.queryByText("search:")).not.toBeInTheDocument();
  });

  it("sends the typed income amount as exact cents", async () => {
    vi.mocked(listTagsFn).mockResolvedValue([]);
    vi.mocked(listTransactionsFn).mockResolvedValue(makeList([]));
    vi.mocked(searchNameSuggestionsFn).mockResolvedValue([]);
    vi.mocked(receiveIncomeFn).mockResolvedValue({ id: "income-1" });
    const { user } = await renderRoute("/transactions");

    const [add] = await screen.findAllByRole("button", { name: "Add" });
    await user.click(add);
    await user.click(await screen.findByRole("menuitem", { name: "Income" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByPlaceholderText(/^e\.g\./), "Mission");
    const amount = within(dialog).getByRole("spinbutton");
    const submit = within(dialog).getByRole("button", { name: "Add Income" });

    await user.type(amount, "1.999");
    await user.click(submit);
    expect(
      await screen.findByText("Enter an amount with at most two decimals."),
    ).toBeInTheDocument();
    expect(receiveIncomeFn).not.toHaveBeenCalled();

    await user.clear(amount);
    await user.type(amount, "0.29");
    await user.click(submit);
    await waitFor(() => expect(receiveIncomeFn).toHaveBeenCalled());
    expect(vi.mocked(receiveIncomeFn).mock.calls[0][0]).toMatchObject({
      data: { name: "Mission", amount: 29 },
    });
  });

  it("sends the typed expense amounts as exact cents", async () => {
    vi.mocked(listTagsFn).mockResolvedValue([]);
    vi.mocked(listTransactionsFn).mockResolvedValue(makeList([]));
    vi.mocked(searchNameSuggestionsFn).mockResolvedValue([]);
    vi.mocked(payExpenseFn).mockResolvedValue({ id: "expense-1" });
    vi.mocked(listPotsFn).mockResolvedValue(
      ["Savings", "Travel"].map((name) => makePot({ name, balance: 113 })),
    );
    const { user } = await renderRoute("/transactions");

    const [add] = await screen.findAllByRole("button", { name: "Add" });
    await user.click(add);
    await user.click(await screen.findByRole("menuitem", { name: "Expense" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByPlaceholderText(/^e\.g\./),
      "Groceries",
    );
    for (const name of [/Savings/, /Travel/]) {
      await user.click(within(dialog).getByRole("button", { name: "Add pot" }));
      await user.click(await screen.findByRole("option", { name }));
    }
    const [first, second] = within(dialog).getAllByRole("spinbutton");
    await user.type(first, "1.13");
    await user.type(second, "0.29");

    await user.click(
      within(dialog).getByRole("button", { name: "Add Expense" }),
    );
    await waitFor(() => expect(payExpenseFn).toHaveBeenCalled());
    expect(vi.mocked(payExpenseFn).mock.calls[0][0]).toMatchObject({
      data: {
        drawFrom: [
          { potId: "pot-Savings", amount: 113 },
          { potId: "pot-Travel", amount: 29 },
        ],
      },
    });
  });

  it("updates the expense total as the amounts are typed", async () => {
    vi.mocked(listTagsFn).mockResolvedValue([]);
    vi.mocked(listTransactionsFn).mockResolvedValue(makeList([]));
    vi.mocked(searchNameSuggestionsFn).mockResolvedValue([]);
    vi.mocked(listPotsFn).mockResolvedValue(
      ["Savings", "Travel"].map((name) => makePot({ name, balance: 113 })),
    );
    const { user } = await renderRoute("/transactions");

    const [add] = await screen.findAllByRole("button", { name: "Add" });
    await user.click(add);
    await user.click(await screen.findByRole("menuitem", { name: "Expense" }));
    const dialog = await screen.findByRole("dialog");
    for (const name of [/Savings/, /Travel/]) {
      await user.click(within(dialog).getByRole("button", { name: "Add pot" }));
      await user.click(await screen.findByRole("option", { name }));
    }
    const [first, second] = within(dialog).getAllByRole("spinbutton");

    await user.type(first, "1.13");
    await user.type(second, "0.29");

    await waitFor(() =>
      expect(within(dialog).getByText(/^Total:/)).toHaveTextContent(
        "Total: 1,42 Ar",
      ),
    );
  });
});
