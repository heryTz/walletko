import { screen } from "@testing-library/react";
import { getSession } from "src/server/functions/session.fn";
import { listTagsFn } from "src/server/functions/tags.fn";
import { listTransactionsFn } from "src/server/functions/transactions.fn";
import { renderRoute } from "tests/helpers/render-route";

describe("authenticated area", () => {
  it("sends a signed-out visitor to the login page", async () => {
    await renderRoute("/transactions", { session: null });

    expect(
      await screen.findByText(
        "Enter your email to sign in or create an account.",
      ),
    ).toBeInTheDocument();
  });

  it("applies a filter without waiting for the session to be checked again", async () => {
    vi.mocked(listTagsFn).mockResolvedValue([]);
    vi.mocked(listTransactionsFn).mockResolvedValue({
      items: [],
      total: 0,
      totalPages: 1,
    });
    const { user } = await renderRoute("/transactions");
    vi.mocked(getSession).mockReturnValue(new Promise(() => {}));

    await user.type(
      await screen.findByRole("textbox", {
        name: "Search transactions by name",
      }),
      "rent",
    );

    expect(await screen.findByText("“rent”")).toBeInTheDocument();
  });
});
