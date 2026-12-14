// The roll button of the dice roller says what it is going to roll.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { read, readJson } from "./helpers.js";

const lang = readJson("lang/en.json");
const lookup = key => key.split(".").reduce((node, part) => node?.[part], lang) ?? lang[key];

function openRoller(numDice, target) {
    const elements = {};
    const element = selector => elements[selector] ??= {
        value: "", label: "", handlers: {},
        click(fn) { this.handlers.click = fn; },
        on(events, fn) { for (const name of events.split(" ")) this.handlers[name] = fn; },
        each() {},
        text(t) { this.label = t; },
        val(v) { if (v === undefined) return this.value; this.value = String(v); }
    };
    const context = vm.createContext({
        Application: class { activateListeners() {} },
        Hooks: { on() {}, off() {} },
        ui: { notifications: { info() {}, warn() {} } },
        canvas: { tokens: { controlled: [] } },
        game: {
            i18n: { localize: lookup, format: (key, data) => lookup(key).replace(/\{(\w+)\}/g, (_, k) => data[k]) },
            settings: { get: () => "publicroll" }
        }
    });
    const DiceTools = vm.runInContext(`${read("modules/apps/utils-app.js")}\n;DiceTools`, context);
    const app = new DiceTools();
    app.updateResourceDisplays = () => {};
    element("#num-dice").value = numDice;
    element("#target-value").value = target;
    // "#a, #b" stands for both elements
    app.activateListeners({
        find: selector => {
            const parts = selector.split(", ").map(element);
            return parts.length === 1 ? parts[0] : { on: (e, fn) => parts.forEach(p => p.on(e, fn)) };
        }
    });
    const label = () => element("#roll-button").label;
    return { element, label };
}

test("the label shows the preset values when the window opens", () => {
    assert.equal(openRoller("7", "6").label(), "Roll 7d10 vs 6");
});

test("typing a value updates the label", () => {
    const { element, label } = openRoller("5", "6");
    element("#num-dice").value = "12";
    element("#num-dice").handlers.input();
    assert.equal(label(), "Roll 12d10 vs 6");
    element("#target-value").value = "8";
    element("#target-value").handlers.change();
    assert.equal(label(), "Roll 12d10 vs 8");
});

test("the plus/minus buttons update the label", () => {
    const { element, label } = openRoller("5", "6");
    element(".step-btn").handlers.click({ preventDefault() {}, currentTarget: { dataset: { stepTarget: "num-dice", step: "1", max: "20" } } });
    assert.equal(label(), "Roll 6d10 vs 6");
});

test("an empty field is shown as 1, which is what gets rolled", () => {
    assert.equal(openRoller("", "").label(), "Roll 1d10 vs 1");
});
