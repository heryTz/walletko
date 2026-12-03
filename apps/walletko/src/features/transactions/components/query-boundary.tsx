import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { CatchBoundary } from "@tanstack/react-router";
import { type ReactNode, Suspense } from "react";
import { ErrorState } from "src/shared/ui/error-state";

function QueryBoundaryError({ reset }: { reset: () => void }) {
  const { reset: resetQueries } = useQueryErrorResetBoundary();
  return (
    <ErrorState
      description="We couldn't load your transactions."
      onRetry={() => {
        resetQueries();
        reset();
      }}
    />
  );
}

export function QueryBoundary({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  return (
    <CatchBoundary
      getResetKey={() => "query"}
      errorComponent={QueryBoundaryError}
    >
      <Suspense fallback={fallback}>{children}</Suspense>
    </CatchBoundary>
  );
}
