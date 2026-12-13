# templates

- `sheets/` hold the ApplicationV2 sheet parts (`PARTS` in `modules/sheets`). `partials/` are included with `{{> ...}}` and must be listed in `preloadHandlebarsTemplates()` in `sf_vtt.js`. `apps/` belongs to the V1 tools window (`modules/apps`). `chat/` is empty.
- Helpers (`equals`, `add`, `times`, ...) are registered in `registerHandlebarsHelpers()` in `sf_vtt.js`. A new helper must be registered there; `tests/templates.test.js` fails on unknown helpers.
- Form field names under `system.*` must exist in `template.json`. A typo silently writes a new field (a past bug: `techniques.knive.thrown`).
- Labels use `{{localize ...}}` keys from `lang/en.json`. Keep both in sync (`tests/i18n.test.js`).
- Element ids must be unique per template. In `apps/utils-app.html` they are also used by the click handlers.
- The Character and NPC sheets duplicate some markup (`sheets/npc/main.hbs` vs `partials/character-sheet-*.hbs`). Check whether a change belongs in both.
- A `{{> ...}}` call that stands alone on an indented line indents every output line of the partial, including line breaks inside a textarea value. Partials with a textarea (`sheet-bio.hbs`, shared by both sheets) are called on the same line as their wrapper; `tests/notes.test.js` checks this.
- A `<button>` showing a Font Awesome icon also needs the class `icon`, otherwise the icon does not render in Foundry.
