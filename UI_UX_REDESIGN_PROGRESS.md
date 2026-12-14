# PANAH Contract (`panahpsych-contract`) — UI/UX Redesign Progress

> **Branch:** `feature/ui-ux-redesign` (from `main` @ `008decb`)  
> **Master Log:** `panahpsych-landing/UI_UX_REDESIGN_PROGRESS.md`

## Completed
- [x] Stage 0–2: Copied `AbarLow`/`AbarMid` fonts to `public/fonts/`, migrated `src/styles/palette.css` & `src/index.css` to PANAH light olive/earth tokens (preserving `#000` `@media print`), added shared `src/styles/tokens.css`, `src/ui/` primitives, and dev-only `preview.html`.
- [x] Milestone 1: Branch renamed to `feature/ui-ux-redesign` and progress file created.
- [x] Milestone 6: Redesigned `src/App.tsx` screen UI onto PANAH `--pnh-*` tokens (fixed `tabular-nums` placeholder shaping on `#national_id`/`#phone`/`#sheba`, expanded `#sheba` to `md:col-span-2`, hid floating print button on mobile `hidden lg:block`), re-skinned `public/discipline.html` to local `AbarLow`/`AbarMid` + PANAH palette, wired `<App />` into `src/preview/main.tsx`. Verified `contract_dom_check.mjs` (16/16 selectors PASS), `npm run lint` (PASS), `npm run build` (PASS, `dist/` clean), `persian_diff.mjs` (`272/272 IDENTICAL`).

## Pending
- [x] Milestone 7–8 & Pre-Release: Updated `AGENTS.md` with `AbarLow`/`AbarMid` & light olive/earth tokens, hardened A4 `@media print` pure-white outer wrapper & `#000` `h1` heading, passed mocked `submit_invited_contract` inline-script regression test + `contract_dom_check.mjs` (`16/16` PASS), `npm run lint` (PASS), `npm run build` (PASS, `dist/` clean, `0` `oklch()` rules), `persian_diff.mjs` (`272/272 IDENTICAL`), `0` merge conflicts with `origin/main`, and pushed `feature/ui-ux-redesign` to GitHub (unmerged, undeployed).

## Modified Files
- `public/fonts/Abar*.woff`, `public/discipline.html`, `index.html`
- `src/styles/palette.css`, `src/styles/tokens.css`, `src/index.css`, `src/App.tsx`
- `src/ui/*`
- `preview.html`, `src/preview/main.tsx`, `src/preview/fixtures.json`
- `AGENTS.md`, `docs/redesign/PROGRESS.md`, `UI_UX_REDESIGN_PROGRESS.md`
