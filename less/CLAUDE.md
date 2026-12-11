# less

- `sf_vtt.less` imports `character_sheet.less` and compiles to `../sf_vtt.css` (see its first line). `character_sheet.css` here is a small leftover (not listed in `system.json`, so Foundry does not load it).
- `system.json` loads only `sf_vtt.css` and `templates/apps/utils-app.css`.
- **`sf_vtt.css` also contains hand-written rules that are not in these sources**: the combat tracker rules (from about line 280 on), including the initiative markers. Recompiling from `less/` overwrites them.
- So for tracker or tools-window styling, edit `sf_vtt.css` (or `templates/apps/utils-app.css`) directly. For character sheet styling, edit the `.less` and carry the change into `sf_vtt.css` by hand unless the user confirms they compile it themselves.
- Before changing how CSS is produced, ask. Moving the hand-written rules into `less/` would be a reasonable cleanup but is an architecture change.
- `tests/css.test.js` checks that every class used in templates is styled. New classes need a rule, or an entry in `UNSTYLED_BASELINE` only if intentionally unstyled.
