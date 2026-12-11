# tests

- Node built-ins only (`node:test`, `node:assert`, `node:vm`). The package is ESM (`"type": "module"`), so test files use `import`. Shared helpers: `helpers.js`.
- Static checks (`manifest`, `i18n`, `templates`, `css`) read files and never load Foundry.
- **Behaviour tests** (`initiative.test.js`) run browser code in a `vm` context with hand-made mocks of `game`, `canvas`, `ui` and `Hooks`. Classic scripts can be loaded this way (`read(file)` plus `;ClassName` to get the class out). ES modules under `modules/` cannot, because `vm` has no module loader here.
- Write the test first and watch it fail for the right reason, then fix. The "hidden initiative" bug was only caught after the fact because a scripted edit silently did nothing.
- Do not weaken a check to make it pass. Fix the code, or for CSS shrink `UNSTYLED_BASELINE` instead of growing it.
- Run: `npm test` from the repo root.
