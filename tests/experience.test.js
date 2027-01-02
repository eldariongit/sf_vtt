// Experience calculator: what it costs to raise a stat, and the window around it.
import test from "node:test";
import assert from "node:assert/strict";
import { read } from "./helpers.js";
import { EXPERIENCE_STATS, experienceCost, settleValues, acceptsTyping } from "../modules/objects/experience.js";

const examples = {
    attribute: [[2, 3, 8], [3, 4, 12], [2, 4, 20], [5, 6, 30], [4, 6, 46]],
    ability: [[0, 1, 3], [1, 2, 2], [0, 2, 5], [4, 5, 8], [5, 6, 20], [4, 6, 28]],
    technique: [[0, 1, 3], [1, 2, 3], [0, 2, 6], [4, 5, 12], [5, 6, 25], [4, 6, 37]],
    chiWill: [[1, 2, 1], [2, 3, 2], [1, 3, 3]],
    health: [[1, 2, 4], [5, 6, 4], [10, 13, 12]]
};

for (const [type, list] of Object.entries(examples)) {
    test(`${type}: the examples from the rules`, () => {
        for (const [from, to, cost] of list) assert.equal(experienceCost(type, from, to), cost, `${from} -> ${to}`);
    });
}

test("nothing to raise costs nothing", () => {
    assert.equal(experienceCost("attribute", 7, 7), 0);
    assert.equal(experienceCost("health", 3, 3), 0);
});

test("values outside the limits have no cost", () => {
    for (const [type, from, to] of [["attribute", 0, 2], ["attribute", 2, 9], ["ability", 8, 8], ["chiWill", 1, 11],
        ["health", 1, 21], ["technique", 3, 2], ["ability", "", 2], ["ability", 1, ""]]) {
        assert.equal(experienceCost(type, from, to), null, `${type} ${from} -> ${to}`);
    }
});

test("there is one row per stat type with its limits", () => {
    assert.deepEqual(EXPERIENCE_STATS.map(s => [s.key, s.min, s.currentMax, s.max]), [
        ["attribute", 1, 7, 8], ["ability", 0, 7, 8], ["technique", 0, 7, 8], ["chiWill", 1, 9, 10], ["health", 1, 19, 20]
    ]);
});

test("only digits up to the limit can be typed", () => {
    assert.ok(acceptsTyping("", 7));
    assert.ok(acceptsTyping("7", 7));
    assert.ok(acceptsTyping("13", 20));
    for (const text of ["8", "a", "-1", "1.5", " "]) assert.ok(!acceptsTyping(text, 7), JSON.stringify(text));
});

test("after leaving a field, too small values are raised", () => {
    assert.deepEqual(settleValues("attribute", "0", ""), { current: "1", wanted: "" });
    assert.deepEqual(settleValues("ability", "4", "2"), { current: "4", wanted: "4" });
    assert.deepEqual(settleValues("health", "", "0"), { current: "", wanted: "1" });
    assert.deepEqual(settleValues("health", "10", "13"), { current: "10", wanted: "13" });
});

async function openWindow() {
    globalThis.foundry = { applications: { api: {
        ApplicationV2: class { async _onRender() {} render() { this.renders = (this.renders ?? 0) + 1; this.rendered = true; } bringToFront() { this.fronted = true; } },
        HandlebarsApplicationMixin: base => class extends base {}
    } } };
    return (await import("../modules/apps/experienceCalculator.js")).default;
}

function fakeRow(type) {
    const field = () => {
        const listeners = {};
        return { value: "", dataset: {}, addEventListener: (n, fn) => { listeners[n] = fn; },
            fire(name) { listeners[name](); } };
    };
    const current = field(), wanted = field(), cost = { textContent: "" };
    const nodes = { ".xp-current": current, ".xp-wanted": wanted, ".xp-cost": cost };
    return { row: { dataset: { stat: type }, querySelector: s => nodes[s] }, current, wanted, cost };
}

const type = (input, value) => { input.value = value; input.fire("input"); };

test("the window shows the cost while typing and refuses other characters", async () => {
    const Calculator = await openWindow();
    const { row, current, wanted, cost } = fakeRow("health");
    const app = new Calculator();
    app.element = { querySelectorAll: () => [row] };
    await app._onRender({}, {});

    type(current, "1");
    type(current, "10");
    assert.equal(cost.textContent, "–");
    // "1" on the way to "13" is below the current value and must stay
    type(wanted, "1");
    assert.equal(wanted.value, "1");
    type(wanted, "13");
    assert.equal(cost.textContent, "12");
    type(wanted, "13x");
    assert.equal(wanted.value, "13");

    type(wanted, "2");
    wanted.fire("change");
    assert.equal(wanted.value, "10");
    assert.equal(cost.textContent, "0");
});

test("opening it a second time keeps the typed values", async () => {
    const Calculator = await openWindow();
    const first = Calculator.open();
    const second = Calculator.open();
    assert.equal(first, second);
    assert.equal(first.renders, 1);
    assert.ok(first.fronted);
});

test("the tools window has a button for the calculator", () => {
    assert.match(read("templates/apps/utils-app-btn.html"), /launcher-experience/);
    assert.match(read("modules/apps/utils-app-btn.js"), /openExperienceCalculator/);
    assert.match(read("sf_vtt.js"), /openExperienceCalculator/);
});

test("the concat helper works with two texts, as the row labels need it", () => {
    const helpers = {};
    const source = read("sf_vtt.js");
    const register = source.slice(source.indexOf("function registerHandlebarsHelpers"));
    new Function("Handlebars", `${register}\nregisterHandlebarsHelpers();`)({
        registerHelper: (name, fn) => { helpers[name] = fn; }
    });
    // Handlebars appends its options object after the written arguments
    const options = { hash: {} };
    assert.equal(helpers.concat("SFVTT.Experience.Type.", "health", options), "SFVTT.Experience.Type.health");
    assert.equal(helpers.concat("a", "b", "c", options), "abc");
});
