// The resource manager follows changes made elsewhere (character sheet, token bars).
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { read } from "./helpers.js";

function openWindow() {
    const hooks = {};
    const Hooks = {
        on(name, fn) { (hooks[name] ??= []).push(fn); return fn; },
        off(name, fn) { hooks[name] = (hooks[name] ?? []).filter(f => f !== fn); }
    };
    const pool = current => ({ current, total: 10, max: 20 });
    const actor = { id: "a1", system: { resources: { health: pool(5), chi: pool(3), willpower: pool(4) }, techniques: { block: { value: 1 } } } };
    const controlled = [{ id: "t1", actor }];

    const context = vm.createContext({
        Application: class { activateListeners() {} close() {} },
        Hooks,
        ui: { notifications: { info() {}, warn() {} } },
        canvas: { tokens: { controlled } },
        game: { i18n: { localize: k => k, format: k => k }, settings: { get: () => "publicroll" } }
    });
    const DiceTools = vm.runInContext(`${read("modules/apps/utils-app.js")}\n;DiceTools`, context);
    const app = new DiceTools();

    const texts = {};
    const clicks = {};
    let writes = 0;
    const html = {
        find: selector => ({
            click(fn) { clicks[selector] = fn; }, each() {}, on() {}, prop() {}, val: () => "5",
            text(value) { texts[selector] = value; if (selector === "#health-display") writes++; }
        })
    };
    app.activateListeners(html);
    return {
        app, html, actor, clicks,
        fire: (name, doc) => (hooks[name] ?? []).forEach(fn => fn(doc)),
        health: () => texts["#health-display"],
        writes: () => writes
    };
}

const CHANGES = [
    ["updateActor", { id: "a1" }, "the character sheet or a token bar"],
    ["updateActorDelta", { parent: { id: "t1" } }, "an unlinked token"],
    ["updateToken", { id: "t1" }, "the selected token itself"]
];

for (const [hook, doc, source] of CHANGES) {
    test(`a change through ${source} (${hook}) updates the display`, () => {
        const { actor, fire, health } = openWindow();
        assert.equal(health(), "5/10");
        actor.system.resources.health.current = 2;
        fire(hook, doc);
        assert.equal(health(), "2/10");
    });
}

test("changes to other actors and tokens are ignored", () => {
    const { fire, writes } = openWindow();
    const before = writes();
    fire("updateActor", { id: "other" });
    fire("updateActorDelta", { parent: { id: "other" } });
    fire("updateToken", { id: "other" });
    assert.equal(writes(), before);
});

test("rendering again does not add listeners, and closing removes them", () => {
    const { app, html, fire, writes } = openWindow();
    app.activateListeners(html);
    for (const [hook, doc] of [...CHANGES, ["controlToken"]]) {
        const before = writes();
        fire(hook, doc);
        assert.equal(writes(), before + 1, hook);
    }
    app.close();
    const before = writes();
    for (const [hook, doc] of [...CHANGES, ["controlToken"]]) fire(hook, doc);
    assert.equal(writes(), before);
});

test("one reset button fills health, chi and willpower of the selected token in one update", async () => {
    const { actor, clicks } = openWindow();
    const updates = [];
    actor.update = async data => updates.push({ ...data });
    await clicks["#resources-reset"]({ preventDefault() {} });
    assert.deepEqual(updates, [{
        "system.resources.health.current": 10,
        "system.resources.chi.current": 10,
        "system.resources.willpower.current": 10
    }]);
});
