# modules/apps: tools window

- `utils-app.js` (`DiceTools`) and `utils-app-btn.js` (`DiceToolsButton`) are **classic scripts** listed under `scripts` in `system.json`, not ES modules. They cannot `import`. They use the global `game`, `Hooks`, `canvas` and jQuery (`html.find(...)`). Shared logic is reached through `game.sfvtt` (set in `sf_vtt.js` at `init`).
- They are V1 `Application`s (`getData`, `activateListeners`). Do not mix in ApplicationV2 APIs. Sheets in `modules/sheets` are the V2 ones.
- Button ids in `templates/apps/utils-app.html` are the contract with the handlers. Rename both together; `npm test` does not check ids against handlers.
- **Initiative buttons:** `#set-initiative` and `#mark-blocking` both go through `applyInitiative()`, which adds the tie breakers (wits, perception, random) and then picks hidden (`submit`) or visible (`setInitiative`). Never call `combat.setInitiative` directly in the hidden state, see `modules/combat/CLAUDE.md`.
- Icons ("acted", "block") are set on `combatant.img`. `setIcon()` asks the GM through the `sf_vtt.markActed` query (registered in `sf_vtt.js`), so the GM client does the write. It toggles: a second click removes the icon.
- `tests/initiative.test.js` loads `utils-app.js` into a `vm` context with mocked Foundry globals. Extend those mocks when a handler uses a new global.
