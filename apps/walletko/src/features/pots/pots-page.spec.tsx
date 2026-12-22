import { screen, within } from "@testing-library/react";
import type { AllocationRuleDTO } from "src/server/contracts/allocation-rule";
import type { PotWithBalanceDTO } from "src/server/contracts/pot";
import {
  addAllocationRuleFn,
  editAllocationRuleFn,
  listAllocationRulesFn,
  testAllocationCriteriaFn,
} from "src/server/functions/allocation-rules.fn";
import {
  createPotTransferFn,
  getTotalBalanceFn,
  listPotsFn,
} from "src/server/functions/pots.fn";
import { listTagsFn } from "src/server/functions/tags.fn";
import { renderRoute } from "tests/helpers/render-route";

const makePot = (
  overrides: Partial<PotWithBalanceDTO> = {},
): PotWithBalanceDTO => ({
  id: "pot-general",
  name: "General",
  color: "#4fb8b2",
  isDefault: false,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  balance: 0,
  ...overrides,
});

const general = makePot({
  id: "pot-general",
  name: "General",
  isDefault: true,
});
const savings = makePot({ id: "pot-savings", name: "Savings" });
const travel = makePot({ id: "pot-travel", name: "Travel" });

const everyIncome = { nameContains: null, tagIds: [] };

const renderPotsPage = (
  pots: PotWithBalanceDTO[],
  rules: AllocationRuleDTO[],
) => {
  vi.mocked(listPotsFn).mockResolvedValue(pots);
  vi.mocked(getTotalBalanceFn).mockResolvedValue({ totalBalance: 0 });
  vi.mocked(listAllocationRulesFn).mockResolvedValue(rules);
  vi.mocked(listTagsFn).mockResolvedValue([
    { id: "tag-bonus", name: "bonus" },
    { id: "tag-rent", name: "rent" },
  ]);
  return renderRoute("/pots");
};

const rulesList = () => screen.getByRole("list", { name: "Allocation rules" });

describe("pots page", () => {
  it("lists the allocation rules as summaries, ending with everything left to the default pot", async () => {
    await renderPotsPage(
      [general, savings, travel],
      [
        {
          id: "rule-1",
          criteria: everyIncome,
          kind: "percentage",
          pours: [
            { potId: "pot-savings", value: 50 },
            { potId: "pot-travel", value: 30 },
          ],
        },
      ],
    );

    await screen.findByRole("list", { name: "Allocation rules" });
    const items = within(rulesList()).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining("50% Savings, 30% Travel, 20% passes on"),
      expect.stringContaining("Everything left → General"),
    ]);
    expect(items[0]).toHaveTextContent("Every income");
    expect(items[1]).toHaveAttribute("aria-disabled", "true");
  });

  it("tells which pots get nothing yet", async () => {
    await renderPotsPage(
      [general, savings, travel],
      [
        {
          id: "rule-1",
          criteria: everyIncome,
          kind: "percentage",
          pours: [{ potId: "pot-savings", value: 50 }],
        },
      ],
    );

    const hints = await screen.findAllByRole("link", {
      name: "Gets nothing yet, add it to a rule",
    });
    expect(hints).toHaveLength(1);
    expect(
      within(screen.getByTestId("pot-row-pot-travel")).getByRole("link", {
        name: "Gets nothing yet, add it to a rule",
      }),
    ).toBeInTheDocument();
  });

  it("adds a rule splitting every income across all pots", async () => {
    vi.mocked(addAllocationRuleFn).mockResolvedValue({ id: "rule-new" });
    const { user } = await renderPotsPage([general, savings, travel], []);

    await user.click(await screen.findByRole("button", { name: "Add rule" }));
    await user.click(await screen.findByRole("button", { name: "Add pot" }));
    await user.click(
      await screen.findByRole("option", {
        name: "Split evenly across all pots",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Save rule" }));

    await vi.waitFor(() =>
      expect(addAllocationRuleFn).toHaveBeenCalledWith({
        data: {
          criteria: { nameContains: "", tagIds: [] },
          kind: "percentage",
          pours: [
            { potId: "pot-general", value: 34 },
            { potId: "pot-savings", value: 33 },
            { potId: "pot-travel", value: 33 },
          ],
        },
      }),
    );
  });

  it("describes each rule's criteria", async () => {
    await renderPotsPage(
      [general, savings],
      [
        {
          id: "rule-1",
          criteria: { nameContains: "salary", tagIds: [] },
          kind: "percentage",
          pours: [{ potId: "pot-savings", value: 10 }],
        },
        {
          id: "rule-2",
          criteria: { nameContains: null, tagIds: ["tag-bonus", "tag-rent"] },
          kind: "percentage",
          pours: [{ potId: "pot-savings", value: 10 }],
        },
        {
          id: "rule-3",
          criteria: { nameContains: "salary", tagIds: ["tag-bonus"] },
          kind: "percentage",
          pours: [{ potId: "pot-savings", value: 10 }],
        },
      ],
    );

    expect(
      await screen.findByText('Name contains "salary"'),
    ).toBeInTheDocument();
    expect(screen.getByText("Tagged bonus or rent")).toBeInTheDocument();
    expect(
      screen.getByText('Name contains "salary" and tagged bonus'),
    ).toBeInTheDocument();
  });

  it("adds a rule that applies only to incomes matching its criteria", async () => {
    vi.mocked(addAllocationRuleFn).mockResolvedValue({ id: "rule-new" });
    const { user } = await renderPotsPage([general, savings], []);

    await user.click(await screen.findByRole("button", { name: "Add rule" }));
    await user.type(
      await screen.findByPlaceholderText("e.g. Salary"),
      "salary",
    );
    await user.click(screen.getByRole("button", { name: "Income tags" }));
    await user.click(await screen.findByRole("option", { name: "bonus" }));
    await user.click(screen.getByRole("button", { name: "Add pot" }));
    await user.click(
      await screen.findByRole("option", {
        name: "Split evenly across all pots",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Save rule" }));

    await vi.waitFor(() =>
      expect(addAllocationRuleFn).toHaveBeenCalledWith({
        data: expect.objectContaining({
          criteria: { nameContains: "salary", tagIds: ["tag-bonus"] },
        }),
      }),
    );
  });

  it("tells whether a sample income matches the rule's criteria", async () => {
    vi.mocked(testAllocationCriteriaFn).mockResolvedValue({ matches: true });
    const { user } = await renderPotsPage([general, savings], []);

    await user.click(await screen.findByRole("button", { name: "Add rule" }));
    await user.type(
      await screen.findByPlaceholderText("e.g. Salary"),
      "salary",
    );
    await user.click(
      screen.getByRole("button", { name: "Test with an income" }),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Sample income name" }),
      "March salary",
    );

    expect(await screen.findByText("Matches this rule")).toBeInTheDocument();
    expect(testAllocationCriteriaFn).toHaveBeenLastCalledWith({
      data: {
        criteria: { nameContains: "salary", tagIds: [] },
        sample: { name: "March salary", tagIds: [] },
      },
    });
  });

  it("adds a rule pouring a typed percentage into a pot, the rest passing on", async () => {
    vi.mocked(addAllocationRuleFn).mockResolvedValue({ id: "rule-new" });
    const { user } = await renderPotsPage([general, savings], []);

    await user.click(await screen.findByRole("button", { name: "Add rule" }));
    await user.click(await screen.findByRole("button", { name: "Add pot" }));
    await user.click(await screen.findByRole("option", { name: /Savings/ }));
    await user.type(
      screen.getByRole("spinbutton", { name: "Savings percentage" }),
      "30",
    );

    expect(
      screen.getByLabelText("Passes on to the next rule"),
    ).toHaveTextContent("70%");

    await user.click(screen.getByRole("button", { name: "Save rule" }));

    await vi.waitFor(() =>
      expect(addAllocationRuleFn).toHaveBeenCalledWith({
        data: {
          criteria: { nameContains: "", tagIds: [] },
          kind: "percentage",
          pours: [{ potId: "pot-savings", value: 30 }],
        },
      }),
    );
  });

  it("edits a fixed rule in cents, rejecting more than two decimals", async () => {
    vi.mocked(editAllocationRuleFn).mockResolvedValue(undefined);
    const { user } = await renderPotsPage(
      [general, savings],
      [
        {
          id: "rule-1",
          criteria: everyIncome,
          kind: "fixed",
          pours: [{ potId: "pot-savings", value: 1999 }],
        },
      ],
    );

    await user.click(
      await screen.findByRole("button", { name: "Actions for rule 1" }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const amount = await screen.findByRole("spinbutton", {
      name: "Savings amount",
    });
    expect(amount).toHaveValue(19.99);

    await user.clear(amount);
    await user.type(amount, "1.135");
    await user.click(screen.getByRole("button", { name: "Save rule" }));
    expect(
      await screen.findByText("Enter an amount with at most two decimals."),
    ).toBeInTheDocument();
    expect(editAllocationRuleFn).not.toHaveBeenCalled();

    await user.clear(amount);
    await user.type(amount, "1.13");
    await user.click(screen.getByRole("button", { name: "Save rule" }));
    await vi.waitFor(() =>
      expect(editAllocationRuleFn).toHaveBeenCalledWith({
        data: expect.objectContaining({
          kind: "fixed",
          pours: [{ potId: "pot-savings", value: 113 }],
        }),
      }),
    );
  });

  it("transfers up to the exact balance of the source pot, in cents", async () => {
    vi.mocked(createPotTransferFn).mockResolvedValue(undefined);
    const { user } = await renderPotsPage(
      [general, makePot({ id: "pot-savings", name: "Savings", balance: 29 })],
      [],
    );

    await user.click(await screen.findByRole("button", { name: /Transfer/ }));
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getAllByRole("button", { name: /Select pot/ })[0],
    );
    await user.click(await screen.findByRole("option", { name: /Savings/ }));
    await user.click(
      within(dialog).getByRole("button", { name: /Select pot/ }),
    );
    await user.click(await screen.findByRole("option", { name: /General/ }));
    const amount = within(dialog).getByRole("spinbutton");
    const submit = within(dialog).getByRole("button", { name: "Transfer" });

    await user.type(amount, "0.3");
    await user.click(submit);
    expect(
      await screen.findByText("Amount exceeds available balance."),
    ).toBeInTheDocument();

    await user.clear(amount);
    await user.type(amount, "0.29");
    await user.click(submit);
    await vi.waitFor(() => expect(createPotTransferFn).toHaveBeenCalled());
    expect(vi.mocked(createPotTransferFn).mock.calls[0][0]).toEqual({
      data: {
        fromPotId: "pot-savings",
        toPotId: "pot-general",
        amount: 29,
      },
    });
  });
});
