# CLAUDE.md

## General rules

- Node.js + pnpm + Turborepo. Use `pnpm`, never `npm`/`yarn`/`bun`. Run workspace tasks through turbo or `pnpm --filter <pkg> <script>`.
- Never add comments to code unless I explicitly ask for them.
- When grilling, ask one question at a time.
- Prefer `type` over `interface` unless the shape will be implemented by a class (`implements`).
- Always define Zod schemas as named constants above the component that uses them, never inline in JSX or validators.
- Inside React components, prefer arrow functions over `function` declarations for handlers and callbacks.
- UI: build on shadcn/ui, style only through theme tokens (no palette colors, no `dark:` color prefixes, no arbitrary font sizes), and share a component only once a second feature uses it (ADR 0002).
- Tests follow ADR 0001.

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
