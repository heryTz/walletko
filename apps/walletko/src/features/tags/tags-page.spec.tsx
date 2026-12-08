import { screen, within } from "@testing-library/react";
import { listAllocationRulesFn } from "src/server/functions/allocation-rules.fn";
import { listPotsFn } from "src/server/functions/pots.fn";
import {
  deleteTagFn,
  listTagsFn,
  listTagsPagedFn,
} from "src/server/functions/tags.fn";
import { renderRoute } from "tests/helpers/render-route";

const mockTagUsedInRules = () => {
  vi.mocked(listTagsPagedFn).mockResolvedValue({
    items: [{ id: "tag-bonus", name: "bonus", count: 0 }],
    total: 1,
    page: 1,
    pageSize: 20,
  });
  vi.mocked(listTagsFn).mockResolvedValue([
    { id: "tag-bonus", name: "bonus" },
    { id: "tag-rent", name: "rent" },
  ]);
  vi.mocked(listPotsFn).mockResolvedValue([
    {
      id: "pot-savings",
      name: "Savings",
      color: "#4fb8b2",
      isDefault: false,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      balance: 0,
    },
  ]);
  const pours = [{ potId: "pot-savings", value: 10 }];
  vi.mocked(listAllocationRulesFn).mockResolvedValue([
    {
      id: "rule-unrelated",
      criteria: { nameContains: null, tagIds: ["tag-rent"] },
      kind: "percentage",
      pours,
    },
    {
      id: "rule-narrowed",
      criteria: { nameContains: "salary", tagIds: ["tag-bonus"] },
      kind: "percentage",
      pours,
    },
    {
      id: "rule-emptied",
      criteria: { nameContains: null, tagIds: ["tag-bonus"] },
      kind: "percentage",
      pours,
    },
  ]);
};

const openDeleteDialog = async () => {
  const { user } = await renderRoute("/tags");
  await user.click(
    await screen.findByRole("button", { name: "Actions for bonus" }),
  );
  await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
  return { user };
};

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

  it("lists the rules using a tag before deleting it, flagging the ones deleted with it", async () => {
    mockTagUsedInRules();

    await openDeleteDialog();

    const rules = await screen.findByRole("list", {
      name: "Rules using this tag",
    });
    const items = within(rules).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Rule 2: Name contains "salary"');
    expect(items[0]).not.toHaveTextContent("Will be deleted");
    expect(items[1]).toHaveTextContent("Rule 3: Tagged bonus");
    expect(items[1]).toHaveTextContent("Will be deleted");
  });

  it("deletes the tag once confirmed", async () => {
    mockTagUsedInRules();
    vi.mocked(deleteTagFn).mockResolvedValue(undefined);
    const { user } = await openDeleteDialog();

    await user.click(await screen.findByRole("button", { name: "Delete" }));

    await vi.waitFor(() =>
      expect(deleteTagFn).toHaveBeenCalledWith({ data: { id: "tag-bonus" } }),
    );
  });
});
