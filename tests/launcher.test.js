// Buttons in the small tools window that open a player's own character sheets.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { read } from "./helpers.js";

function openLauncher({ isGM, actors = [] }) {
    const hooks = {};
    const clicks = {};
    const opened = [];
    let renders = 0;
    const documents = actors.map(a => ({
        img: `${a.id}.png`, ...a,
        sheet: { render: () => opened.push(a.id) }
    }));
    documents.get = id => documents.find(a => a.id === id);
    const element = selector => ({
        click(fn) { clicks[selector] = fn; return this; },
        on() { return this; },
        val() { return ""; },
        text() { return this; },
        attr() { return this; },
        toggle() { return this; }
    });
    const context = vm.createContext({
        Application: class { activateListeners() {} getData() { return {}; } render() { renders++; } },
        Hooks: { once: (name, fn) => { hooks[name] = fn; }, on: (name, fn) => { hooks[name] = fn; } },
        foundry: {},
        game: {
            user: { isGM },
            actors: documents,
            i18n: { lang: "en", localize: k => k },
            settings: { register() {}, get: () => "" }
        }
    });
    const Button = vm.runInContext(`${read("modules/apps/utils-app-btn.js")}\n;DiceToolsButton`, context);
    hooks.init?.();
    const app = new Button();
    context.game.diceToolsButton = app;
    app.activateListeners({ find: element });
    return {
        app, hooks, opened,
        click: id => clicks[".launcher-character"]({ currentTarget: { dataset: { actorId: id } } }),
        renders: () => renders
    };
}

const actors = [
    { id: "b", name: "Ryu", isOwner: true },
    { id: "x", name: "Sagat", isOwner: false },
    { id: "a", name: "Chun-Li", isOwner: true }
];
const names = app => Array.from(app.getData().characters, c => c.name);

test("players get one entry per owned character, sorted by name", () => {
    assert.deepEqual(names(openLauncher({ isGM: false, actors }).app), ["Chun-Li", "Ryu"]);
});

test("the GM gets no character buttons", () => {
    assert.deepEqual(names(openLauncher({ isGM: true, actors }).app), []);
});

test("a button opens that character's sheet", () => {
    const { click, opened } = openLauncher({ isGM: false, actors });
    click("b");
    assert.deepEqual(opened, ["b"]);
});

test("the buttons follow new, deleted, renamed and reassigned characters", () => {
    const { hooks, renders } = openLauncher({ isGM: false, actors });
    hooks.createActor({});
    hooks.deleteActor({});
    hooks.updateActor({}, { name: "Ken" });
    hooks.updateActor({}, { ownership: {} });
    assert.equal(renders(), 4);
    hooks.updateActor({}, { system: { resources: {} } });
    assert.equal(renders(), 4);
});

test("the GM's window is never rendered again, the date field may be in use", () => {
    const { hooks, renders } = openLauncher({ isGM: true, actors });
    hooks.createActor({});
    hooks.updateActor({}, { name: "Ken" });
    assert.equal(renders(), 0);
});

test("the template places the character buttons below the tools button", () => {
    const template = read("templates/apps/utils-app-btn.html");
    assert.ok(template.indexOf("launcher-character") > template.indexOf("launcher-button"));
});
