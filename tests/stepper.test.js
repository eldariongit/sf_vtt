// Plus/minus buttons next to the number inputs of the tools window.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { read, templateFiles } from "./helpers.js";

const FIELDS = [
    { id: "num-dice", max: 20 },
    { id: "target-value", max: 10 },
    { id: "initiative-value", max: 15 },
];

/** Clicks the stepper button of an input; returns the resulting input value. */
function step(field, direction, start) {
    const inputs = { [field.id]: { value: start } };
    let click;
    const context = vm.createContext({
        Application: class { activateListeners() {} },
        Hooks: { on() {}, off() {} },
        ui: { notifications: { info() {}, warn() {} } },
        canvas: { tokens: { controlled: [] } },
        game: { i18n: { localize: k => k, format: k => k }, settings: { get: () => "publicroll" } }
    });
    const DiceTools = vm.runInContext(`${read("modules/apps/utils-app.js")}\n;DiceTools`, context);
    const app = new DiceTools();
    app.updateResourceDisplays = () => {};
    app.activateListeners({
        find: selector => {
            const input = inputs[selector.replace("#", "")];
            return {
                click: fn => { if (selector === ".step-btn") click = fn; },
                each() {},
                on() {},
                text() {},
                val: v => {
                    if (v === undefined) return input?.value;
                    input.value = v;
                }
            };
        }
    });
    click({
        preventDefault() {},
        currentTarget: { dataset: { stepTarget: field.id, step: String(direction), max: String(field.max) } }
    });
    return String(inputs[field.id].value);
}

for (const field of FIELDS) {
    test(`stepper of #${field.id}: minus never goes below 1, plus never above ${field.max}`, () => {
        assert.equal(step(field, -1, ""), "1", "minus on empty field");
        assert.equal(step(field, +1, ""), String(field.max), "plus on empty field");
        assert.equal(step(field, -1, "1"), "1");
        assert.equal(step(field, -1, "0"), "1");
        assert.equal(step(field, +1, String(field.max)), String(field.max));
        assert.equal(step(field, +1, String(field.max + 5)), String(field.max));
        assert.equal(step(field, -1, "5"), "4");
        assert.equal(step(field, +1, "5"), "6");
    });
}

test("every stepper button in the template points to an existing input and has a limit", () => {
    const html = read("templates/apps/utils-app.html");
    const buttons = [...html.matchAll(/<button[^>]*class="[^"]*step-btn[^"]*"[^>]*>/g)].map(m => m[0]);
    assert.equal(buttons.length, FIELDS.length * 2);
    for (const b of buttons) {
        const target = b.match(/data-step-target="([^"]+)"/)?.[1];
        const max = Number(b.match(/data-max="([^"]+)"/)?.[1]);
        const field = FIELDS.find(f => f.id === target);
        assert.ok(field, `unknown target in ${b}`);
        assert.equal(max, field.max, `wrong max in ${b}`);
        assert.ok(html.includes(`id="${target}"`), `no input #${target}`);
    }
    assert.ok(templateFiles().includes("templates/apps/utils-app.html"));
});
