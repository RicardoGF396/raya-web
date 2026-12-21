# raya-web

Raya is the weekly construction payroll system that replaces Normis' Excel files.
This repo is the frontend: React 19 + Vite + TypeScript, styled with **rgf-ds**, the house design
system. It never reads or writes the database — every read and write goes through `raya-api`.

**Read `docs/spec.md` before starting. Work only on the sprint you are asked to.**

## Commands

```bash
npm install          # install
npm run dev          # http://localhost:5173
npm run lint         # eslint
npm run typecheck    # tsc -b --noEmit
npm test             # vitest
npm run test:e2e     # playwright (desktop + mobile)
npm run build        # production build
npm run api:types    # regenerate src/types/api.ts from ../raya-api/openapi.json
```

## Rules

- **UI comes from `rgf-ds`.** Import components from the package; never copy one into this repo and
  never rebuild one that already exists there. Check its exports first.
- **The design system is ours to fix.** When a component is missing, broken or does not fit, the fix
  belongs in [`rgf-design-system`](https://github.com/RicardoGF396/rgf-design-system) (`packages/ui`),
  published as `rgf-ds` — not in a local workaround. If a local patch is unavoidable to keep a sprint
  moving, put it in `src/components/`, leave a `// TODO(rgf-ds):` with what the design system should
  do instead, and open an issue there.
- `rgf-ds` is built on Base UI: composition uses the `render` prop, not `asChild`.
- Icons come from [Phosphor](https://phosphoricons.com) (`@phosphor-icons/react`). Never mix icon
  sets: a second set shows up as a different stroke weight and corner radius sitting in the same
  row. `weight="fill"` is the filled cut — do not fill an outline icon by hand.
- Tokens come from the design system (`rgf-ds/theme.css`). Brand overrides, if any, go in
  `src/styles.css` — never hard-coded colours in components.
- User-facing strings are Spanish and are written in place, where they are used. The system is
  Spanish only and will never be translated, so there is no message catalogue: the indirection
  would never pay for itself. Code, identifiers, comments, tests and commits are English.
- The glossary in the API's CLAUDE.md is the vocabulary: obra, residente, encargado, raya. Those
  words are the client's, so use them exactly and do not drift into synonyms.
- Money arrives as integer cents and is formatted only at the edge, with `src/lib/format.ts`
  (`$1,234.56`, dates in Mexican Spanish).
- API types are generated, not hand-written: after `raya-api` changes, run `npm run openapi:write`
  there, then `npm run api:types` here.
- Server state goes through TanStack Query; forms through react-hook-form + Zod.
- Admin screens are built for a desktop; `/c/:token` (sprint 3B) is built for a phone.

## Layout

```
src/
  app/         router, providers, shell
  features/    one folder per area (auth, health, …)
  components/  only what rgf-ds genuinely does not cover
  lib/         api client, supabase, env, formatting
  types/api.ts generated from the API's OpenAPI document
e2e/           playwright
tests/         vitest
```
