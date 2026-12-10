// Runs the #set-initiative click handler of DiceTools against a mocked Foundry.
// While initiatives are hidden, nothing may be written to the combat: a written value
// reorders the tracker on every client.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { read } from "./helpers.js";

async function clickSetInitiative({ visible }) {
    const written = [];
    const submitted = [];
    const handlers = {};
    const attributes = { wits: { value: 2 }, perception: { value: 3 } };
    const context = vm.createContext({
        Application: class { activateListeners() {} },
        Hooks: { on() {} },
        ui: { notifications: { info() {}, warn() {} } },
        canvas: { tokens: { controlled: [{ id: "t1", name: "Ryu", actor: { system: { attributes } } }] } },
        game: {
            i18n: { localize: k => k, format: k => k },
            combat: {
                getCombatantByToken: () => ({ id: "c1" }),
                setInitiative: async id => written.push(id)
            },
            sfvtt: { initiative: { isVisible: () => visible, submit: (_, c) => submitted.push(c.id) } }
        }
    });
    const DiceTools = vm.runInContext(`${read("modules/apps/utils-app.js")}\n;DiceTools`, context);
    const app = new DiceTools();
    app.updateResourceDisplays = () => {};
    app.activateListeners({
        find: selector => ({ click: fn => { handlers[selector] = fn; }, val: () => "5" })
    });
    await handlers["#set-initiative"]({ preventDefault() {} });
    return { written, submitted };
}

test("setting initiative while hidden submits it without writing to the combat", async () => {
    assert.deepEqual(await clickSetInitiative({ visible: false }), { written: [], submitted: ["c1"] });
});

test("setting initiative while visible writes it to the combat", async () => {
    assert.deepEqual(await clickSetInitiative({ visible: true }), { written: ["c1"], submitted: [] });
});
