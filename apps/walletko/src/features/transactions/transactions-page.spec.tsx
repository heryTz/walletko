import { screen } from "@testing-library/react";
import type { TransactionDTO } from "src/server/contracts/transaction";
import { listTagsFn } from "src/server/functions/tags.fn";
import { listTransactionsFn } from "src/server/functions/transactions.fn";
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
});
