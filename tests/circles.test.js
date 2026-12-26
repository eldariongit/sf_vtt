// The second Fighter sheet shows circles instead of digits.
import test from "node:test";
import assert from "node:assert/strict";
import {
    CIRCLE_GROUPS, BLOCKS, circleCount, clickedValue, attributeColumns, abilityColumns,
    techniqueColumns, resourceTracks, renownTracks
} from "../modules/objects/circles.js";
import { read, readJson, flatten } from "./helpers.js";

const schema = readJson("template.json").Actor.Fighter;
const lang = flatten(readJson("lang/en.json"));
const system = () => structuredClone(schema);
const filled = list => list.filter(d => d.filled).length;

globalThis.foundry = {
    applications: {
        api: { HandlebarsApplicationMixin: Base => Base },
        sheets: { ActorSheetV2: class { async _prepareContext() { return { user: {}, document: this.document, editable: this.isEditable }; } _onClose() {} async _onRender() {} } },
        ux: { Tabs: class { bind() {} } }
    }
};

test("every group has its own setting with 5 circles as default", () => {
    assert.deepEqual(Object.keys(schema.circles), CIRCLE_GROUPS);
    assert.ok(Object.values(schema.circles).every(n => n === 5));
    for (const group of CIRCLE_GROUPS) assert.ok(lang[`SFVTT.Circles.Group.${group}`], group);
});

test("5 or 8 circles as chosen, but a higher value is never cut off", () => {
    const circles = n => ({ circles: { physical: n } });
    assert.equal(circleCount(circles(5), "physical", 3), 5);
    assert.equal(circleCount(circles("8"), "physical", 3), 8);
    assert.equal(circleCount(circles(5), "physical", 6), 8);
    assert.equal(circleCount({}, "physical", 0), 5);
});

test("clicking a circle sets that value, clicking the last filled one empties it", () => {
    assert.equal(clickedValue(2, 4), 4);
    assert.equal(clickedValue(4, 2), 2);
    assert.equal(clickedValue(3, 3), 2);
    assert.equal(clickedValue(1, 1), 0);
});

test("attributes are grouped physical, social, mental", () => {
    const s = system();
    s.attributes.strength.value = 3;
    s.circles.social = 8;
    const [physical, social, mental] = attributeColumns(s, new Set());
    assert.deepEqual(physical.rows.map(r => r.path), ["strength", "dexterity", "stamina"].map(k => `system.attributes.${k}.value`));
    assert.equal(filled(physical.rows[0].dots), 3);
    assert.equal(physical.rows[0].dots.length, 5);
    assert.equal(social.rows[0].dots.length, 8);
    assert.equal(mental.rows.length, 3);
});

test("abilities respect the extended setting, weapon techniques are their own group", () => {
    const s = system();
    s.circles.weaponTechniques = 8;
    const count = () => abilityColumns(s, new Set()).flatMap(c => c.rows).length;
    const all = count();
    s.settings.showExtendedSkills.value = false;
    assert.ok(count() < all);
    const { basic, weapons } = techniqueColumns(s, new Set());
    assert.equal(basic.flatMap(c => c.rows).length, 6);
    assert.equal(weapons.flatMap(c => c.rows).length, 11);
    assert.equal(basic[0].rows[0].dots.length, 5);
    assert.equal(weapons[0].rows[0].dots.length, 8);
});

test("resources: circles for the maximum, ticked boxes for the used points", () => {
    const s = system();
    Object.assign(s.resources.chi, { total: 5, current: 4 });
    const [health, chi, willpower] = resourceTracks(s, new Set());
    assert.deepEqual([health.dots.length, chi.dots.length, willpower.dots.length], [20, 10, 10]);
    assert.deepEqual([health.boxes.length, chi.boxes.length], [20, 10]);
    assert.equal(filled(chi.dots), 5);
    assert.deepEqual(chi.boxes.map(b => b.ticked).slice(0, 3), [true, false, false]);
    assert.deepEqual([chi.boxes[4].off, chi.boxes[5].off], [false, true]);
});

test("renown: circles for permanent, boxes for temporary", () => {
    const s = system();
    Object.assign(s.renown.honor, { permanent: 2, temp: 7 });
    const honor = renownTracks(s, new Set()).find(t => t.key === "honor");
    assert.equal(filled(honor.dots), 2);
    assert.equal(honor.boxes.filter(b => b.ticked).length, 7);
    assert.equal(honor.boxes.length, 10);
});

async function circleSheet({ editable = true } = {}) {
    const { default: Sheet } = await import("../modules/sheets/sfCircleSheet.js");
    const sheet = new Sheet();
    const updates = [];
    sheet.isEditable = editable;
    sheet.render = () => {};
    sheet.actor = { system: system(), update: async data => updates.push(data) };
    const act = (name, dataset) => Sheet.DEFAULT_OPTIONS.actions[name].call(sheet, {}, { dataset });
    return { sheet, updates, act };
}

test("blocks are locked until their own button is clicked, and again after closing", async () => {
    const { sheet, updates, act } = await circleSheet();
    const click = { block: "attributes", path: "system.attributes.strength.value", level: "3" };
    await act("setCircle", click);
    assert.deepEqual(updates, []);
    act("toggleCircleLock", { block: "abilities" });
    await act("setCircle", click);
    assert.deepEqual(updates, []);
    act("toggleCircleLock", { block: "attributes" });
    await act("setCircle", click);
    assert.deepEqual(updates, [{ "system.attributes.strength.value": 3 }]);
    sheet._onClose({});
    await act("setCircle", click);
    assert.equal(updates.length, 1);
});

test("read-only sheets cannot be unlocked", async () => {
    const { updates, act } = await circleSheet({ editable: false });
    act("toggleCircleLock", { block: "resources" });
    await act("setBox", { block: "resources", key: "chi", level: "1" });
    assert.deepEqual(updates, []);
});

test("boxes change the used or temporary points, a new maximum keeps the used ones", async () => {
    const { sheet, updates, act } = await circleSheet();
    Object.assign(sheet.actor.system.resources.chi, { total: 5, current: 4 });
    act("toggleCircleLock", { block: "resources" });
    act("toggleCircleLock", { block: "renown" });
    await act("setBox", { block: "resources", key: "chi", level: "3" });
    await act("setBox", { block: "resources", key: "chi", level: "1" });
    await act("setCircle", { block: "resources", path: "system.resources.chi.total", level: "8" });
    await act("setBox", { block: "renown", key: "glory", level: "2" });
    assert.deepEqual(updates, [
        { "system.resources.chi.current": 2 },
        { "system.resources.chi.current": 5 },
        { "system.resources.chi.total": 8, "system.resources.chi.current": 7 },
        { "system.renown.glory.temp": 2 }
    ]);
});

test("the circle sheet is a second, non-default Fighter sheet with digits kept on the first", () => {
    const entry = read("sf_vtt.js");
    assert.match(entry, /sfCharacterSheet, \{\s*types: \["Fighter"\], makeDefault: true/);
    assert.match(entry, /sfCircleSheet, \{\s*types: \["Fighter"\], makeDefault: false/);
    assert.match(read("modules/sheets/sfCharacterSheet.js"), /backgroundDots: false/);
    assert.match(read("modules/sheets/sfNpcSheet.js"), /backgroundDots: true/);
    for (const block of BLOCKS) assert.ok(read("templates/partials/circle-sheet-" + (block === "attributes" || block === "abilities" ? block : "combat") + ".hbs").includes(`locks.${block}`), block);
});

test("Chi and Willpower share a line, as do Glory (left) and Honor (right)", () => {
    assert.deepEqual(resourceTracks(system(), new Set()).map(t => !!t.wide), [true, false, false]);
    assert.deepEqual(renownTracks(system(), new Set()).map(t => t.key), ["glory", "honor"]);
    const combat = read("templates/partials/circle-sheet-combat.hbs");
    assert.equal(combat.match(/<div class="sf-track-grid">/g)?.length, 2);
    assert.match(read("templates/partials/sheet-circle-track.hbs"), /sf-track \{\{#if wide\}\}wide\{\{\/if\}\}/);
    assert.match(read("sf_vtt.css"), /\.sf-track\.wide\s*\{\s*grid-column: 1 \/ -1;/);
});
