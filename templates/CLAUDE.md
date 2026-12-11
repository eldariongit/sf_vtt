# templates

- `sheets/` hold the ApplicationV2 sheet parts (`PARTS` in `modules/sheets`). `partials/` are included with `{{> ...}}` and must be listed in `preloadHandlebarsTemplates()` in `sf_vtt.js`. `apps/` belongs to the V1 tools window (`modules/apps`). `chat/` is empty.
- Helpers (`equals`, `add`, `times`, ...) are registered in `registerHandlebarsHelpers()` in `sf_vtt.js`. A new helper must be registered there; `tests/templates.test.js` fails on unknown helpers.
- Form field names under `system.*` must exist in `template.json`. A typo silently writes a new field (a past bug: `techniques.knive.thrown`).
- Labels use `{{localize ...}}` keys from `lang/en.json`. Keep both in sync (`tests/i18n.test.js`).
- Element ids must be unique per template. In `apps/utils-app.html` they are also used by the click handlers.
- The Character and NPC sheets duplicate some markup (`sheets/npc/main.hbs` vs `partials/character-sheet-*.hbs`). Check whether a change belongs in both.
