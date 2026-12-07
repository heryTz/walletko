import { screen, within } from "@testing-library/react";
import type { AllocationRuleDTO } from "src/server/contracts/allocation-rule";
import type { PotWithBalanceDTO } from "src/server/contracts/pot";
import {
  addAllocationRuleFn,
  listAllocationRulesFn,
} from "src/server/functions/allocation-rules.fn";
import { getTotalBalanceFn, listPotsFn } from "src/server/functions/pots.fn";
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

const renderPotsPage = (
  pots: PotWithBalanceDTO[],
  rules: AllocationRuleDTO[],
) => {
  vi.mocked(listPotsFn).mockResolvedValue(pots);
  vi.mocked(getTotalBalanceFn).mockResolvedValue({ totalBalance: 0 });
  vi.mocked(listAllocationRulesFn).mockResolvedValue(rules);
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
    expect(items[1]).toHaveAttribute("aria-disabled", "true");
  });

  it("tells which pots get nothing yet", async () => {
    await renderPotsPage(
      [general, savings, travel],
      [
        {
          id: "rule-1",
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
    await user.click(
      await screen.findByRole("button", { name: "Split across all pots" }),
    );
    await user.click(screen.getByRole("button", { name: "Save rule" }));

    await vi.waitFor(() =>
      expect(addAllocationRuleFn).toHaveBeenCalledWith({
        data: {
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
});
