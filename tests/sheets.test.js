// Runs the actor sheet classes against a minimal Foundry stand-in.
import test from "node:test";
import assert from "node:assert/strict";

const parentRenders = [];
const storage = new Map();
globalThis.sessionStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
globalThis.foundry = {
    applications: {
        api: { HandlebarsApplicationMixin: Base => Base },
        sheets: { ActorSheetV2: class { async _onRender(context) { parentRenders.push(context); } _onClose() {} } },
        ux: { Tabs: class { bind() {} } }
    }
};

for (const name of ["sfCharacterSheet", "sfNpcSheet"]) {
    test(`${name} keeps Foundry's own render hook, which binds drag and drop`, async () => {
        const { default: Sheet } = await import(`../modules/sheets/${name}.js`);
        const sheet = new Sheet();
        sheet.actor = { id: "a0", system: { settings: {} } };
        sheet.element = { querySelectorAll: () => [], querySelector: () => null, addEventListener() {} };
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

/** A character sheet with two tab buttons; `shown` is the last one that was opened. */
async function openSheet(restoreTab, sheet) {
    const { default: Sheet } = await import("../modules/sheets/sfCharacterSheet.js");
    sheet ??= new Sheet();
    sheet.actor = { id: "a1", system: { settings: { restoreTab: { value: restoreTab } } } };
    const listeners = {};
    let shown = "tab1";
    const buttons = ["tab1", "tab4"].map(tab => ({
        tab,
        addEventListener: (_, fn) => { listeners[tab] = fn; },
        click() { shown = tab; listeners[tab]?.({ currentTarget: this }); }
    }));
    globalThis.$ = element => ({ data: () => element.tab });
    sheet.element = { querySelectorAll: selector => (selector === ".tabs .item" ? buttons : []), querySelector: () => null, addEventListener() {} };
    sheet.form = { querySelector: () => ({ querySelector: selector => buttons.find(b => selector.includes(b.tab)) }) };
    await sheet._onRender({}, {});
    return { sheet, shown: () => shown, open: tab => buttons.find(b => b.tab === tab).click() };
}

for (const restoreTab of [true, false]) {
    test(`an open sheet keeps its tab when it renders again (restore ${restoreTab ? "on" : "off"})`, async () => {
        storage.clear();
        const first = await openSheet(restoreTab);
        first.open("tab4");
        assert.equal((await openSheet(restoreTab, first.sheet)).shown(), "tab4");
    });
}

for (const [restoreTab, expected] of [[true, "tab4"], [false, "tab1"]]) {
    const state = restoreTab ? "on" : "off";
    test(`closing and reopening shows ${expected} with restore ${state}`, async () => {
        storage.clear();
        const first = await openSheet(restoreTab);
        first.open("tab4");
        first.sheet._onClose({});
        assert.equal((await openSheet(restoreTab, first.sheet)).shown(), expected);
    });

    test(`after a reload the sheet shows ${expected} with restore ${state}`, async () => {
        storage.clear();
        (await openSheet(restoreTab)).open("tab4");
        assert.equal((await openSheet(restoreTab)).shown(), expected);
    });
}

test("the + button creates a maneuver on the actor and opens it, read-only sheets do nothing", async () => {
    const { maneuverActions } = await import("../modules/sheets/maneuverSupport.js");
    const created = [];
    const opened = [];
    globalThis.game = { i18n: { localize: k => k } };
    const sheet = editable => ({
        isEditable: editable,
        actor: { items: [{ type: "maneuver", name: "Old", sort: 30 }], createEmbeddedDocuments: async (kind, data) => { created.push([kind, ...data]); return [{ sheet: { render: force => opened.push(force) } }]; } }
    });
    await maneuverActions.addManeuver.call(sheet(false));
    assert.deepEqual(created, []);
    await maneuverActions.addManeuver.call(sheet(true));
    assert.deepEqual(created, [["Item", { name: "SFVTT.Maneuver.New", type: "maneuver", sort: 40 }]]);
    assert.deepEqual(opened, [true]);
});
