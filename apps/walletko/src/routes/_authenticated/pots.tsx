import { createFileRoute } from "@tanstack/react-router";
import { PotsPage } from "src/features/pots/pots-page";
import { allocationRulesQuery, potsQuery } from "src/features/pots/queries";
import { tagsQuery } from "src/features/tags/queries";
import { totalBalanceQuery } from "src/shared/queries/total-balance";

export const Route = createFileRoute("/_authenticated/pots")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(potsQuery),
      context.queryClient.ensureQueryData(allocationRulesQuery),
      context.queryClient.ensureQueryData(tagsQuery),
      context.queryClient.ensureQueryData(totalBalanceQuery),
    ]);
  },
  component: PotsPage,
});
