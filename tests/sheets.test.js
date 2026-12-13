// Runs the actor sheet classes against a minimal Foundry stand-in.
import test from "node:test";
import assert from "node:assert/strict";

const parentRenders = [];
globalThis.sessionStorage = { getItem: () => null, setItem() {} };
globalThis.foundry = {
    applications: {
        api: { HandlebarsApplicationMixin: Base => Base },
        sheets: { ActorSheetV2: class { async _onRender(context) { parentRenders.push(context); } } },
        ux: { Tabs: class { bind() {} } }
    }
};

for (const name of ["sfCharacterSheet", "sfNpcSheet"]) {
    test(`${name} keeps Foundry's own render hook, which binds drag and drop`, async () => {
        const { default: Sheet } = await import(`../modules/sheets/${name}.js`);
        const sheet = new Sheet();
        sheet.element = { querySelectorAll: () => [], querySelector: () => null };
        const context = { name };
        await sheet._onRender(context, {});
        assert.ok(parentRenders.includes(context));
    });
}

test("the book button opens the background library, or warns if there is none", async () => {
    const { backgroundActions } = await import("../modules/sheets/backgroundActions.js");
    const opened = [];
    const warnings = [];
    let pack = { render: force => opened.push(force) };
    globalThis.game = { packs: { get: id => (id === "world.sf-backgrounds" ? pack : undefined) }, i18n: { localize: k => k } };
    globalThis.ui = { notifications: { warn: message => warnings.push(message) } };

    backgroundActions.openBackgroundLibrary();
    assert.deepEqual(opened, [true]);
    pack = undefined;
    backgroundActions.openBackgroundLibrary();
    assert.equal(warnings.length, 1);
});
