# CLAUDE.md

- Never use Tailwind palette color classes (e.g. `bg-green-500`, `text-sky-600`, `text-emerald-*`) in components. Every color must come from a semantic CSS token registered in `@theme inline` (e.g. `bg-income-subtle`, `text-transfer`, `bg-destructive-subtle`). Dark mode is handled by swapping token values in `.dark {}` — never use `dark:` prefixes on color classes.
- Never add comments to code unless I explicitly ask for them.
- When grilling, ask one question at a time.
- Prefer `type` over `interface` unless the shape will be implemented by a class (`implements`).
- Always define Zod schemas as named constants above the component that uses them, never inline in JSX or validators.
- Inside React components, prefer arrow functions over `function` declarations for handlers and callbacks.
- Always use existing UI components (e.g. `Button`, `Input`) instead of raw HTML elements when an equivalent exists. If an elementary, reusable piece of UI has no existing component, create one rather than inlining raw markup.
- Build on shadcn/ui components and its design system as much as possible. Prefer adding/composing shadcn/ui primitives over hand-rolling new ones, and follow shadcn/ui conventions (composition, variants via `cva`, the `cn` helper) when extending them.

## Commits, branching & PRs

- Trunk-based: `main` is the only long-lived branch and must always be shippable.
- Branch off `main` as `<issue-number>-<slug>` (short slug, 2-3 words, e.g. `123-login-form`).
- One PR per ticket, referencing the issue. PRs are squash-merged.
- Commit messages and PR titles follow [Conventional Commits](https://www.conventionalcommits.org/); the squashed PR title is what release-please versions from.
- PR descriptions: briefly explain the problem, then the solution. 2-3 sentences at most.

## Agent skills

### Issue tracker

Issues live in GitHub Issues (`heryTz/walletko`), via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
