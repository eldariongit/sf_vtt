# modules/combat: hidden initiative

`initiative.js` exports the singleton `sfvttInit` and `registerInitiativeHooks()`, both wired up in `sf_vtt.js`.
`DiceTools` reaches it as `game.sfvtt.initiative`, because classic scripts cannot import.

## How it works
- Every client holds `{ combatId, state, map }`. `state` is `"hidden"`, `"visible"` or `undefined` (a late joiner waiting for the GM). `map` is combatantId to initiative.
- **The combat document stays untouched while hidden.** The value only lives in the local maps and travels over the socket (`system.sf_vtt`). A document write would reorder the tracker on every client and leak who is faster. Never call `combat.setInitiative` in the hidden state, except in `reveal()`.
- `game.socket.emit` does **not** echo to the sender. `submit()` stores locally first, then emits.
- **Reveal (GM):** writes all map values to the combat, emits `reveal`, then every client sets `visible` and clears its map.
- **New round or combat start:** the `updateCombat` hook (any `changed.round`) runs on every client. It resets to `hidden` and clears the map; the GM also nulls the document initiatives.
- **Late join:** a player sets `state = undefined`, emits `requestState`, and the GM answers with `stateReply`. The GM mirrors its state to `sessionStorage` to survive its own reload.
- `renderCombatTracker` replaces `.token-initiative` content with `?` or a green `!` whenever the state is not `visible`, so the real number never reaches the DOM.

## Open points
- The v13 tracker selectors (`.combatant[data-combatant-id]`, `.token-initiative`) come from memory. If a row has no initiative cell, the code logs its HTML.
- The socket carries the values to everyone, as specified. Anyone reading network traffic can see hidden values. Sending only the combatant id (value to the GM only) would close that.

## Tests
`tests/initiative.test.js` covers the button handlers against mocks. The state machine itself is only tested in Foundry, so any change here needs a manual run with a GM and two players.
