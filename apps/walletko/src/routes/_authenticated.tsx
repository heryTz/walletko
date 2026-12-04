import {
  createFileRoute,
  Outlet,
  redirect,
  useRouter,
} from "@tanstack/react-router";
import { AppLayout } from "src/shared/layout/app-layout";
import { sessionKeys, sessionQuery } from "src/shared/queries/session";
import { ErrorState } from "src/shared/ui/error-state";

function AuthenticatedError({ reset }: { reset: () => void }) {
  const router = useRouter();

  const retry = () => {
    reset();
    router.invalidate();
  };

  return (
    <div className="flex h-svh items-center justify-center bg-desk px-4">
      <ErrorState
        title="Something went wrong"
        description="We couldn't load your workspace."
        onRetry={retry}
        className="w-full max-w-sm"
      />
    </div>
  );
}

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context: { queryClient } }) => {
    const session = await queryClient.ensureQueryData({
      ...sessionQuery,
      revalidateIfStale: true,
    });
    if (!session) {
      queryClient.removeQueries({ queryKey: sessionKeys.all });
      throw redirect({ to: "/login" });
    }
    return session;
  },
  errorComponent: ({ reset }) => <AuthenticatedError reset={reset} />,
  component: () => (
    <AppLayout>
      <Outlet />
    </AppLayout>
  ),
});
