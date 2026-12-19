// The game date above the tools button: the GM sets it, everyone sees it.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { read } from "./helpers.js";

function openLauncher({ isGM, stored = "" }) {
    const hooks = {};
    const settings = {};
    let value = stored;
    let writes = 0;
    const elements = {};
    const element = selector => elements[selector] ??= {
        value: "", assigned: 0, content: "", title: "", visible: true, handlers: {},
        click() {},
        on(event, fn) { this.handlers[event] = fn; return this; },
        val(v) { if (v === undefined) return this.value; this.value = v; this.assigned++; return this; },
        text(t) { this.content = t; return this; },
        attr(_, t) { this.title = t; return this; },
        toggle(v) { this.visible = v; return this; }
    };
    const html = { find: element };
    const context = vm.createContext({
        Application: class { activateListeners() {} getData() { return {}; } },
        Hooks: { once: (name, fn) => { hooks[name] = fn; }, on() {} },
        foundry: {},
        game: {
            user: { isGM },
            actors: [],
            i18n: { lang: "en", localize: k => k },
            settings: {
                register: (scope, key, config) => { settings[`${scope}.${key}`] = config; },
                get: () => value,
                set: async (_, __, v) => { value = v; writes++; settings["sf_vtt.gameDate"].onChange(v); }
            }
        }
    });
    const Button = vm.runInContext(`${read("modules/apps/utils-app-btn.js")}\n;DiceToolsButton`, context);
    hooks.init();
    const app = new Button();
    app.element = html;
    context.game.diceToolsButton = app;
    app.activateListeners(html);
    return {
        app, settings,
        input: element("input.launcher-date"),
        label: element("div.launcher-date"),
        pick: v => { const input = element("input.launcher-date"); input.value = v; input.handlers.change({ currentTarget: input }); },
        stored: () => value,
        writes: () => writes
    };
}

test("the date is a world setting, so only the GM can change it", () => {
    const { settings } = openLauncher({ isGM: true });
    assert.equal(settings["sf_vtt.gameDate"].scope, "world");
    assert.equal(settings["sf_vtt.gameDate"].config, false);
});

test("the template gets to know whether to show the input or plain text", () => {
    assert.equal(openLauncher({ isGM: true }).app.getData().isGM, true);
    assert.equal(openLauncher({ isGM: false }).app.getData().isGM, false);
});

test("players read the date as text, with the weekday as mouse-over", () => {
    const { label } = openLauncher({ isGM: false, stored: "2026-03-14" });
    assert.equal(label.content, "Mar 14, 2026");
    assert.equal(label.title, "Saturday, March 14, 2026");
    assert.ok(label.visible);
});

test("without a date players see nothing", () => {
    assert.equal(openLauncher({ isGM: false }).label.visible, false);
});

test("the GM's input shows the stored date and saves a picked one", () => {
    const { input, pick, stored } = openLauncher({ isGM: true, stored: "1992-02-29" });
    assert.equal(input.value, "1992-02-29");
    pick("2027-01-01");
    assert.equal(stored(), "2027-01-01");
});

test("a half typed year is not saved, an emptied field is", () => {
    const { pick, stored, writes } = openLauncher({ isGM: true, stored: "2026-03-14" });
    for (const partial of ["0002-03-14", "0020-03-14", "0202-03-14"]) pick(partial);
    assert.equal(writes(), 0);
    pick("");
    assert.equal(stored(), "");
});

test("saving does not rewrite the field the GM is typing in", () => {
    const { input, pick } = openLauncher({ isGM: true, stored: "2026-03-14" });
    const before = input.assigned;
    pick("2026-03-01");
    assert.equal(input.assigned, before);
});
