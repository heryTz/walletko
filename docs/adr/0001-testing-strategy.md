# Each layer is tested at its own seam: domain units, mocked services, Drizzle against Postgres, and route-level UI tests that fake only server functions

Every test checks one layer through its public interface and fakes only what sits on the other side of that layer's seam. The server keeps its domain / application / infrastructure split, and each layer has its own kind of test. The frontend follows Kent C. Dodds' [Write tests. Not too many. Mostly integration.](https://kentcdodds.com/blog/write-tests): tests check what a user sees, through real routes, and should survive refactors.

## Server

- **Domain:** entities and value objects (`Money`, `Percentage`, `Expense`, ...) get unit specs (`*.spec.ts`).
- **Application:** service specs mock the repository ports with `vi.fn`, typed against the port types. Reads are stubs that return fixtures. Assertions cover only what the service persists: the entities passed to `save` / `delete` and their state. Which read methods a service calls, and in which order, is never asserted. There are no in-memory repositories or `InMemoryUnitOfWork`.
- **Infrastructure:** every Drizzle repository and query has an integration test (`*.integration.ts`) against a real Postgres started once per run with Testcontainers. Repository tests write through the port and read back. Tables are truncated between tests.

Asserting on writes is an exception to "test behaviour, not implementation": for a service, what it persists is its observable output. Because services never touch Postgres in their specs, the repository integration tests are the only proof that persistence works, so no repository is exempt.

## Frontend

- **Route level by default.** A `renderRoute(url)` helper renders the real route through the real router (memory history) with a fresh `QueryClient` per test, so loaders, guards, search params and suspense run. Tests use Testing Library and query the screen the way a user would. Each test covers one user-visible behaviour.
- **Component level only for reusable widgets** in `src/shared/components` that carry real logic of their own (e.g. allocation sliders).
- **Server functions are the only fake.** UI tests `vi.mock` the modules in `src/server/functions/*.fn.ts` and return fixtures. They are the contract between client and server, so faking them keeps everything on the client real. `vi.mock` on any other module, and shallow rendering, are not allowed.
- UI tests run in a separate Vitest project with a `jsdom` environment.

## Across the repo

- **End-to-end tests:** none for now. Each layer is tested at its seam and TypeScript checks that the seams agree. Adding them is a new decision, taken when a regression slips through.
- **Coverage:** no target. The bar is that every rule worth naming has a test.
- **Location:** tests sit next to the code they test: `<file>.spec.ts(x)` and `<file>.integration.ts`. The top-level `tests/` folder holds only shared support code (Testcontainers setup, DB helpers, fixtures, `renderRoute`), never specs.

## Conventions

- Test through the public interface: inputs in, outputs and observable effects out. Rules the type system already prevents don't need tests; if a test needs `as any` to reach a case, drop it.
- Arrange, act, assert, kept visually separate. One behaviour per test, which may take several assertions.
- Expected values are literals or data, never computed by reusing production logic.
- Keep the setup that matters inside the test: factory helpers with defaults, passing only what makes the case special. No shared mutable state set up in `beforeEach`.
- Name tests after the rule, not the data. `describe` holds the setup and `it` what happens, so together they read as a sentence: "when started with existing items, appends a new default item".
- Tests are independent: fresh instances every time, no order dependence.
- Inject ids, clocks and other non-deterministic sources. Wait for conditions (`findBy*`), never for durations.
- Prefer assertions that keep passing when unrelated details change (`toMatchObject`, a single property) unless the whole shape is the behaviour.

## Considered Options

- **In-memory repositories with shared contract tests run against both implementations**: rejected. Every port needs a second implementation kept in sync, for specs that mocks cover more cheaply.
- **Service specs as integration tests against Postgres**: rejected. Slower, and a service's own rules and error branches are easier to reach with stubbed reads.
- **Asserting every port call in service specs, reads included**: rejected. Reads are an implementation detail; specs would break when a service changes how it loads data.
- **Testing only the Drizzle repositories with tricky persistence**: rejected. With services mocked, the simple repositories would have no test at all.
- **MSW on `/_serverFn/*`**: rejected. It depends on TanStack Start's internal URL and serialization format.
- **Component-level tests for pages**: rejected. Loaders, guards, search params and suspense wouldn't run.
- **Playwright end-to-end smoke tests**: rejected for now. Most setup cost (OTP email, auth, browsers in CI) for the least new coverage.
- **A coverage threshold in CI**: rejected. It rewards tests written to hit lines rather than check behaviour.
- **Specs mirrored under `tests/`**: rejected. Tests next to their code are easier to find and move with it.
