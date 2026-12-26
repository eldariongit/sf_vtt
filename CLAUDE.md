@AGENTS.md

# Claude Code notes

AGENTS.md has the repo map, conventions and test workflow. This file adds what is easy to get wrong.
Folder-specific notes are in `CLAUDE.md` files next to the code (`modules/combat`, `modules/apps`, `templates`, `less`, `tests`).

## Things to know before editing
- **Foundry v13 only.** Actor sheets are ApplicationV2 (`HandlebarsApplicationMixin`). The tools window (`DiceTools`) is still a V1 `Application` with jQuery and is a classic script, see `modules/apps/CLAUDE.md`.
- **Foundry cannot run locally.** `npm test` only does static checks plus a few mocked-Foundry tests. Say plainly when behaviour is untested in Foundry, and name any DOM selector or API that comes from memory instead of the docs.
- **Mixed line endings (LF and CRLF).** Edit with the Edit tool. If you script a multi-line replace, handle `\r\n` and assert that the pattern matched exactly once, otherwise it fails silently.
- **`sf_vtt.css` is not purely generated.** The sheet styles come from `less/`, but the combat tracker and initiative rules (end of the file) were added by hand. Do not recompile over it, see `less/CLAUDE.md`.
- `worktrees/` holds stray git worktrees. Ignore it.
- `.github/copilot-instructions.md` only points to AGENTS.md. Keep the agent instructions there, not in two places.

## Hidden initiative (summary)
Initiatives are hidden each round and revealed by the GM. Details and invariants: `modules/combat/CLAUDE.md`.
Logging from this feature starts with `DEBUG: `. Keep it until the feature is confirmed stable in play, then remove it by searching for that prefix.

## Git
Do not commit, push or create branches unless asked. The user commits and merges on `main` themselves.

## Backgrounds
Backgrounds are embedded items of type `background`. The old actor fields `system.backgrounds` stay in `template.json` only as the source of the migration (`modules/objects/backgroundMigration.js`) and as a backup. Do not show or edit them; remove them only when the user says the migration is verified.
- The background list on the actor sheets is locked whenever a sheet is opened (`_backgroundsUnlocked`, `modules/sheets/backgroundActions.js`). A new way of changing backgrounds from the sheet has to respect the lock.
- Sheet overrides of Foundry render hooks (`_preRender`, `_onRender`) must call `super`. Skipping it silently removed drag and drop from the actor sheets (`tests/sheets.test.js`).

## Maneuvers
Maneuvers are being moved to embedded items of type `maneuver` (`modules/objects/maneuvers.js`, sheet `sfManeuverSheet`). The old fields `system.maneuvers` and their rows stay on both actor sheets, the new list sits directly below; players move their maneuvers by hand. There is no automatic migration on purpose. Remove the old fields only when the user says so.
The order of the maneuver items is the item `sort` value (equal values by name), changed by drag and drop on the sheet and set to the end for new items. Combos work the same way (`modules/objects/itemOrder.js`, `modules/sheets/itemSorting.js`). The drop handler `_onDropItem` and the drag data come from memory of the v13 API, not from the docs.

## Combos
Items of type `combo` (`modules/objects/combos.js`, sheet `sfComboSheet`) chain maneuvers **by name**. Basic maneuvers come from the technique values, jumping ones also need a maneuver item called "Jump"; items with the modifier `noCombo` are left out. The old `system.combos` fields stay on both actor sheets until the user says otherwise, no migration.

## Two Fighter sheets
`sfCharacterSheet` (digits, default) and `sfCircleSheet` (circles, inherits from it) share all templates; `circleView` in the context switches the five value blocks to the `circle-sheet-*` partials. Same actor data. Resources: circles show `total`, ticked boxes `total - current`. `system.circles.*` holds 5 or 8 per group. Each block has its own lock (`_unlockedBlocks`).
