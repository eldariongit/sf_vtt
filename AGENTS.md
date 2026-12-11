# Agents

## Purpose
This repository is a Foundry VTT system for Street Fighter: The Story Telling Game. Agent work should prioritize compatibility with Foundry's runtime and the existing sheet/template architecture.

## Repository map
- `system.json`: Foundry load configuration, compatibility, initiative, and primary token attribute.
- `sf_vtt.js`: entry point that registers sheets, templates, hooks, and helpers.
- `template.json`: canonical actor/item data schema. Changes here affect saved world data.
- `modules/`: source for behavior, hooks, apps, objects, and sheets.
- `templates/`: Handlebars templates and partials.
- `tests/`: dependency-free static checks (`node:test`) for manifests, i18n keys, templates, and CSS. `package.json` exists only to run them; Foundry ignores it.

## Working conventions
- Prefer changes in `modules/` and `templates/` over editing generated or bundled assets.
- Keep `template.json` and any sheet/template code in sync when adding or removing data fields.
- Follow existing Foundry patterns: use `Hooks.once("init")`, `Hooks.once("ready")`, and `Hooks.on(...)` where appropriate.
- Reuse `CONFIG.SFVTT` for global constants and shared configuration.
- Preserve existing Handlebars helper usage and preload any new partials in `sf_vtt.js`.
- Use `submitOnChange` patterns when adding forms unless a large submission flow is required.
- Reuse `sessionStorage` patterns for per-actor UI state.

## Review checkpoints
- Structural changes to `template.json` need review because they affect saved data.
- Changes to `system.json` need review because they affect what Foundry loads.
- When introducing new sheet behavior, validate the corresponding Handlebars template paths and context keys.

## Debugging
- There is no build system and no runtime dependency; `package.json` only defines the test script.
- Run the static checks with `npm test` (or `node --test`, Node 20+) from the repo root. Run them after changing `template.json`, `lang/en.json`, templates, partials, CSS, or the preload list in `sf_vtt.js`.
- Iterate by editing source files and reloading Foundry.
- Check the browser/Foundry console for missing template paths, API mismatches, and runtime exceptions.

## Tests
- Test files live in `tests/*.test.js`; shared helpers are in `tests/helpers.js`. Use only Node built-ins unless a dev dependency is clearly needed.
- `manifest`: `system.json`/`template.json` validity and referenced files. `i18n`: every localize/format key and `template.json` label exists in `lang/en.json`. `templates`: paths, preloaded partials, helpers, balanced tags/blocks, unique ids, form field names vs `template.json`. `css`: balanced braces, `url()` targets, classes used vs styled.
- `UNSTYLED_BASELINE` in `tests/css.test.js` lists classes that are used but intentionally unstyled; remove entries once they get a rule.
- When adding a template, partial, or data field, update the code so these checks pass rather than loosening the tests.

## Preferred implementation flow
1. Inspect the existing sheet, actor, or hook that owns the behavior you want to change.
2. Update the smallest surface area needed.
3. Verify the related templates and data shape still match.
4. Run `npm test`.
5. Reload Foundry and confirm the behavior works in the UI.
