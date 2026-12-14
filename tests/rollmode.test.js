// The dice roller panel has its own roll mode buttons. They must use the same stored mode as the
// chat buttons, and rolled results must be posted with that mode (whisper/blind).
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { read } from "./helpers.js";

function load({ mode = "publicroll" } = {}) {
    const stored = { mode };
    const handlers = {};
    const buttons = ["publicroll", "gmroll", "blindroll", "selfroll"].map(m => ({
        dataset: { rollMode: m },
        attrs: {},
        setAttribute(k, v) { this.attrs[k] = v; }
    }));
    const context = vm.createContext({
        Application: class { activateListeners() {} },
        Hooks: { on() {}, off() {} },
        ui: { notifications: { info() {}, warn() {} } },
        canvas: { tokens: { controlled: [] } },
        ChatMessage: { getWhisperRecipients: () => [{ id: "gm1" }] },
        game: {
            user: { id: "p1" },
            i18n: { localize: k => k, format: k => k },
            settings: {
                get: (scope, key) => (scope === "core" && key === "rollMode" ? stored.mode : undefined),
                set: async (scope, key, value) => { if (scope === "core" && key === "rollMode") stored.mode = value; }
            }
        }
    });
    const DiceTools = vm.runInContext(`${read("modules/apps/utils-app.js")}\n;DiceTools`, context);
    const app = new DiceTools();
    app.updateResourceDisplays = () => {};
    const html = {
        find: selector => ({
            click: fn => { handlers[selector] = fn; },
            each: fn => { if (selector === "[data-roll-mode]") buttons.forEach((b, i) => fn(i, b)); },
            on() {},
            text() {},
            val: () => "5"
        })
    };
    return { DiceTools, app, html, handlers, buttons, stored, context };
}

test("applyRollMode sets whisper and blind like the chat roll modes", () => {
    const { DiceTools } = load();
    const apply = mode => JSON.parse(JSON.stringify(DiceTools.applyRollMode({ content: "x" }, mode)));
    assert.deepEqual(apply("publicroll"), { content: "x", whisper: [], blind: false });
    assert.deepEqual(apply("gmroll"), { content: "x", whisper: ["gm1"], blind: false });
    assert.deepEqual(apply("blindroll"), { content: "x", whisper: ["gm1"], blind: true });
    assert.deepEqual(apply("selfroll"), { content: "x", whisper: ["p1"], blind: false });
});

test("clicking a roll mode button stores the mode in the shared core setting", async () => {
    const { app, html, handlers, stored } = load();
    app.activateListeners(html);
    await handlers["[data-roll-mode]"]({ preventDefault() {}, currentTarget: { dataset: { rollMode: "blindroll" } } });
    assert.equal(stored.mode, "blindroll");
});

test("the panel buttons show the stored mode as pressed", () => {
    const { app, html, buttons } = load({ mode: "gmroll" });
    app.activateListeners(html);
    assert.deepEqual(buttons.map(b => b.attrs["aria-pressed"]), ["false", "true", "false", "false"]);
});

test("the panel follows a mode change made elsewhere (chat buttons)", () => {
    const { app, html, buttons, stored } = load();
    app.activateListeners(html);
    stored.mode = "selfroll";
    app.syncRollMode(html);
    assert.deepEqual(buttons.map(b => b.attrs["aria-pressed"]), ["false", "false", "false", "true"]);
});

test("a rolled result is posted as a roll message, so Foundry can hide blind rolls from the roller", async () => {
    const { app, html, handlers, context } = load({ mode: "blindroll" });
    const created = [];
    const roll = { dice: [{ results: [{ count: 1 }] }], render: async () => "<div></div>" };
    context.Roll = class { async evaluate() { return roll; } };
    context.AudioHelper = { play() {} };
    context.CONFIG = { sounds: {} };
    context.$ = () => ({ find: () => ({ remove() {} }), 0: { outerHTML: "<div></div>" } });
    context.ChatMessage.create = data => created.push(data);
    context.ChatMessage.getSpeaker = () => ({});
    app.activateListeners({
        find: selector => ({
            click: fn => { handlers[selector] = fn; },
            each() {},
            on() {},
            text() {},
            val: () => "5"
        })
    });
    await handlers["#roll-button"]({ preventDefault() {} });
    assert.equal(created.length, 1);
    assert.equal(created[0].blind, true);
    assert.deepEqual(created[0].whisper, ["gm1"]);
    assert.equal(created[0].rolls.length, 1);
    assert.equal(created[0].rolls[0], roll);
});
