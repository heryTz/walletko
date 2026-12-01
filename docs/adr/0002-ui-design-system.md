# UI is built on shadcn/ui primitives we own, styled only through semantic tokens, with components shared on second use

The UI is built on [shadcn/ui](https://ui.shadcn.com/) (`base-nova` style on Base UI, lucide icons). shadcn copies component source into the repo, so the primitives are our code: we compose and extend them rather than hand-rolling new ones, and every visual value comes from the theme in `src/styles.css`, so the look can change by editing tokens instead of components.

## Components

- Build on shadcn primitives. Compose existing ones before writing a new one, and add missing ones with `shadcn add`.
- Primitives in `src/shared/ui` are edited directly: change their variants, sizes and styles in place. Variants use `cva`; classes are merged with `cn`.
- Never use a raw HTML element when a component exists for it (`Button`, `Input`, ...). An elementary, reusable piece of UI with no component gets one rather than being inlined as raw markup.

## Placement

- `src/shared/ui`: reusable, presentation-only building blocks, from shadcn or custom (`button`, `dialog`, `money`, `empty-state`, `page-fab`).
- `src/shared/components`: shared blocks that carry domain logic (allocation sliders).
- `src/shared/form`: form fields.
- `src/features/<feature>/components`: everything else. A component starts in its feature and moves to `src/shared` only once a second feature needs it.
- Features never import from each other, and `src/shared` never imports from a feature. Both are enforced by dependency-cruiser.

## Styling

- **Color:** every color comes from a semantic token registered in `@theme inline` (`bg-income-subtle`, `text-transfer`, `bg-destructive-subtle`). Tailwind palette classes (`bg-green-500`, `text-sky-600`) are not allowed. Dark mode swaps token values in `.dark {}`; color classes never use the `dark:` prefix.
- **Typography:** font sizes come from Tailwind's `text-*` scale or `--text-*` tokens added to `@theme`. Arbitrary font sizes (`text-[13px]`) are not allowed.
- **Spacing and radius:** Tailwind's spacing scale and the radius tokens.
- **Arbitrary values** are allowed only for one-off layout dimensions (`min-w-[160px]`).

## Considered Options

- **`src/shared/ui` holding only generic shadcn primitives, with app-specific pieces in `src/shared/components`**: rejected. The split that matters is presentation versus domain logic, not shadcn versus custom.
- **A single shared folder for all reusable UI**: rejected. Blocks with domain logic would sit among generic primitives.
- **Moving a component to `src/shared` as soon as it looks reusable**: rejected. It fills `shared` with guesses about future reuse.
- **Allowing features to import each other's components**: rejected. Features would couple to each other's internals, and shared pieces would have no clear home.
- **Keeping primitives close to upstream and customising through wrappers**: rejected. It adds a 1:1 wrapper layer for the rare benefit of re-syncing with shadcn, which a diff handles when needed.
- **Tokens for color only, arbitrary values allowed elsewhere**: rejected. Font sizes had already drifted into five values for one "small text" role.
- **Tokens for every dimension, widths and heights included**: rejected. One-off layout sizes would each need a token used once.
