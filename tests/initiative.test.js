// Runs the set-initiative and block click handlers of DiceTools against a mocked Foundry.
// While initiatives are hidden, nothing may be written to the combat: a written value
// reorders the tracker on every client.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { read } from "./helpers.js";

async function click(button, { visible, dexterity = [3] }) {
    const written = [];
    const submitted = [];
    const handlers = {};
    const icons = [];
    const tokens = dexterity.map((value, i) => ({
        id: `t${i + 1}`,
        name: "Ryu",
        actor: {
            system: {
                attributes: { wits: { value: 2 }, perception: { value: 3 }, dexterity: { value } },
                techniques: { block: { value: 1 } }
            }
        }
    }));
    const context = vm.createContext({
        Application: class { activateListeners() {} },
        Hooks: { on() {} },
        ui: { notifications: { info() {}, warn() {} } },
        canvas: { tokens: { controlled: tokens } },
        game: {
            i18n: { localize: k => k, format: k => k },
            settings: { get: () => "publicroll" },
            combat: {
                getCombatantByToken: id => ({ id: id.replace("t", "c") }),
                setInitiative: async (id, value) => written.push([id, Math.floor(value)])
            },
            sfvtt: { initiative: { isVisible: () => visible, submit: (_, c, value) => submitted.push([c.id, Math.floor(value)]) } }
        }
    });
    const DiceTools = vm.runInContext(`${read("modules/apps/utils-app.js")}\n;DiceTools`, context);
    const app = new DiceTools();
    app.updateResourceDisplays = () => {};
    app.setIcon = async (_, marked) => icons.push(...marked.map(t => t.id));
    app.activateListeners({
        find: selector => ({ click: fn => { handlers[selector] = fn; }, each() {}, on() {}, text() {}, val: () => "5" })
    });
    await handlers[button]({ preventDefault() {} });
    return { written, submitted, icons };
}

test("setting initiative while hidden submits it without writing to the combat", async () => {
    assert.deepEqual(await click("#set-initiative", { visible: false }),
        { written: [], submitted: [["c1", 5]], icons: [] });
});

test("setting initiative while visible writes it to the combat", async () => {
    assert.deepEqual(await click("#set-initiative", { visible: true }),
        { written: [["c1", 5]], submitted: [], icons: [] });
});

test("block while hidden submits each token's own block speed and shows no icon", async () => {
    assert.deepEqual(await click("#mark-blocking", { visible: false, dexterity: [3, 5] }),
        { written: [], submitted: [["c1", 7], ["c2", 9]], icons: [] });
});

test("block while visible writes the block speed and sets the icon", async () => {
    assert.deepEqual(await click("#mark-blocking", { visible: true, dexterity: [3, 5] }),
        { written: [["c1", 7], ["c2", 9]], submitted: [], icons: ["t1", "t2"] });
});
