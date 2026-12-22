// The background list of the actor sheets is locked until the lock button is clicked.
import test from "node:test";
import assert from "node:assert/strict";
import { backgroundActions, refuseBackgroundDrop } from "../modules/sheets/backgroundActions.js";
import { read } from "./helpers.js";

function sheet({ unlocked, editable = true } = {}) {
    const calls = [];
    const item = {
        name: "Fame",
        update: async () => calls.push("update"),
        delete: async () => calls.push("delete"),
        sheet: { render: () => calls.push("open") }
    };
    return {
        calls,
        isEditable: editable,
        _backgroundsUnlocked: unlocked,
        render: () => calls.push("render"),
        actor: {
            items: { get: () => item },
            createEmbeddedDocuments: async () => { calls.push("create"); return [item]; }
        }
    };
}
const target = { dataset: { itemId: "1", level: "3" } };
const use = async s => {
    for (const action of ["addBackground", "setBackgroundLevel", "deleteBackground", "openBackground"]) {
        await backgroundActions[action].call(s, {}, target);
    }
};

globalThis.game = { i18n: { localize: k => k } };
globalThis.foundry = { applications: { api: { DialogV2: { confirm: async () => true } } }, utils: { escapeHTML: s => s } };

test("a locked list cannot be changed or opened", async () => {
    const s = sheet();
    await use(s);
    assert.deepEqual(s.calls, []);
});

test("an unlocked list can", async () => {
    const s = sheet({ unlocked: true });
    await use(s);
    assert.deepEqual(s.calls, ["create", "open", "update", "delete", "open"]);
});

test("the lock button toggles and renders again, but not on read-only sheets", () => {
    const s = sheet();
    backgroundActions.toggleBackgroundLock.call(s);
    assert.equal(s._backgroundsUnlocked, true);
    backgroundActions.toggleBackgroundLock.call(s);
    assert.equal(s._backgroundsUnlocked, false);
    assert.deepEqual(s.calls, ["render", "render"]);

    const readOnly = sheet({ editable: false });
    backgroundActions.toggleBackgroundLock.call(readOnly);
    assert.deepEqual(readOnly.calls, []);
});

test("backgrounds cannot be dropped on a locked list, other items can", () => {
    const warnings = [];
    globalThis.ui = { notifications: { warn: m => warnings.push(m) } };
    assert.equal(refuseBackgroundDrop(sheet(), { type: "background" }), true);
    assert.equal(warnings.length, 1);
    assert.equal(refuseBackgroundDrop(sheet(), { type: "maneuver" }), false);
    assert.equal(refuseBackgroundDrop(sheet({ unlocked: true }), { type: "background" }), false);
    assert.equal(refuseBackgroundDrop(sheet({ editable: false }), { type: "background" }), false);
});

test("the template shows the matching icon and the controls only when unlocked", () => {
    const src = read("templates/partials/sheet-backgrounds.hbs");
    assert.match(src, /\{\{#if backgroundsUnlocked\}\}fa-lock\{\{else\}\}fa-lock-open\{\{\/if\}\}/);
    for (const action of ["addBackground", "setBackgroundLevel", "deleteBackground", "openBackground"]) {
        const before = src.slice(0, src.indexOf(`data-action="${action}"`));
        const open = before.lastIndexOf("backgroundsUnlocked}}");
        assert.ok(open > before.lastIndexOf("{{/if}}"), `${action} is not inside the unlocked block`);
    }
});

test("both actor sheets start locked again after closing and refuse drops", () => {
    for (const file of ["modules/sheets/sfCharacterSheet.js", "modules/sheets/sfNpcSheet.js"]) {
        const src = read(file);
        assert.match(src, /_onClose\(options\) \{[\s\S]*?this\._backgroundsUnlocked = false;/, file);
        assert.match(src, /refuseBackgroundDrop\(this, item\)/, file);
        assert.match(src, /backgroundsUnlocked: /, file);
    }
});
