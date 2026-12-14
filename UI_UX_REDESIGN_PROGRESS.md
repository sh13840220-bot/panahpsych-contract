# PANAH Contract (`panahpsych-contract`) — UI/UX Redesign Progress

> **Branch:** `feature/ui-ux-redesign` (from `main` @ `008decb`)  
> **Master Log:** `panahpsych-landing/UI_UX_REDESIGN_PROGRESS.md`

## Completed
- [x] Stage 0–2: Copied `AbarLow`/`AbarMid` fonts to `public/fonts/`, migrated `src/styles/palette.css` & `src/index.css` to PANAH light olive/earth tokens (preserving `#000` `@media print`), added shared `src/styles/tokens.css`, `src/ui/` primitives, and dev-only `preview.html`.
- [x] Milestone 1: Branch renamed to `feature/ui-ux-redesign` and progress file created.

## Pending
- [ ] Milestone 6: Redesign `src/App.tsx` screen UI (fixing placeholder letter-spacing, mobile print button overlap, signature centering), re-skin `public/discipline.html`, wire `preview.html`, and run `contract_dom_check.mjs`.
- [ ] Milestone 7–8: Final lint, build, Persian string diff, browser verification, and report.

## Modified Files
- `public/fonts/Abar*.woff`, `index.html`
- `src/styles/palette.css`, `src/styles/tokens.css`, `src/index.css`
- `src/ui/*`
- `preview.html`, `src/preview/main.tsx`, `src/preview/fixtures.json`
- `docs/redesign/PROGRESS.md`, `UI_UX_REDESIGN_PROGRESS.md`
