import { screen } from "@testing-library/react";
import { listTagsPagedFn } from "src/server/functions/tags.fn";
import { renderRoute } from "tests/helpers/render-route";

describe("tags page", () => {
  it("lists the user's tags with how often each is used", async () => {
    vi.mocked(listTagsPagedFn).mockResolvedValue({
      items: [
        { id: "tag-1", name: "groceries", count: 3 },
        { id: "tag-2", name: "rent", count: 0 },
      ],
      total: 2,
      page: 1,
      pageSize: 20,
    });

    await renderRoute("/tags");

    expect(await screen.findByText("groceries")).toBeInTheDocument();
    expect(screen.getByText("rent")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("shows an empty state when the user has no tags", async () => {
    vi.mocked(listTagsPagedFn).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
    });

    await renderRoute("/tags");

    expect(
      await screen.findByText("No tags yet. Add your first tag above."),
    ).toBeInTheDocument();
  });
});
