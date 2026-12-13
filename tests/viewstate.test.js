// Saving a field re-renders the whole sheet. Scroll position and focus have to survive that.
import test from "node:test";
import assert from "node:assert/strict";
import { captureViewState, restoreViewState } from "../modules/sheets/viewState.js";

/** Minimal stand-in for a sheet element with a scroll container and named inputs. */
function sheet({ scrollTop = 0, focused = null, names = [] } = {}) {
    const scroller = { scrollTop };
    const focusCalls = [];
    const inputs = names.map(name => ({ name, focus: options => focusCalls.push([name, options]) }));
    const root = {
        ownerDocument: { activeElement: inputs.find(i => i.name === focused) ?? null },
        contains: el => inputs.includes(el),
        querySelector: selector => selector === ".scroller"
            ? scroller
            : inputs.find(i => selector === `[name="${i.name}"]`) ?? null
    };
    return { root, scroller, focusCalls };
}

const names = ["system.maneuvers.a.name", "system.maneuvers.a.speed"];

test("scroll position and focused field carry over to the re-rendered sheet", () => {
    const state = captureViewState(sheet({ scrollTop: 840, focused: names[1], names }).root);
    const next = sheet({ names });
    restoreViewState(next.root, state);
    assert.equal(next.scroller.scrollTop, 840);
    assert.deepEqual(next.focusCalls, [[names[1], { preventScroll: true }]]);
});

test("nothing is focused when the focus was outside the sheet", () => {
    const state = captureViewState(sheet({ scrollTop: 10, names }).root);
    const next = sheet({ names });
    restoreViewState(next.root, state);
    assert.equal(next.scroller.scrollTop, 10);
    assert.deepEqual(next.focusCalls, []);
});

test("first render has nothing to capture or restore", () => {
    assert.equal(captureViewState(undefined), null);
    const next = sheet({ names });
    restoreViewState(next.root, null);
    assert.equal(next.scroller.scrollTop, 0);
});
