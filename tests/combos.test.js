// Combo items: which maneuvers can be chained and how a chain is shown.
import test from "node:test";
import assert from "node:assert/strict";
import { comboChoices, comboText, comboSlots, comboRows, nextComboSort } from "../modules/objects/combos.js";
import { MODIFIERS } from "../modules/objects/maneuvers.js";
import { read, readJson, flatten } from "./helpers.js";

const maneuver = (name, noCombo = false, sort = 0) => ({ id: name, name, sort, type: "maneuver", system: { modifiers: { noCombo } } });
const actor = (techniques, items = []) => ({
    system: { techniques: Object.fromEntries(Object.entries(techniques).map(([k, value]) => [k, { value }])) },
    items
});
const combo = (first = "", second = "", third = "", dizzy = false) => ({ first, second, third, dizzy });

test("the example character gets exactly the listed maneuvers", () => {
    const items = [maneuver("Jump", false, 10), maneuver("Double Hit-Kick", false, 20), maneuver("Kipp-Up", true, 30)];
    assert.deepEqual(comboChoices(actor({ kick: 2, block: 1, punch: 0, grab: 0 }, items)), [
        "Short Kick", "Forward Kick", "Roundhouse Kick",
        "Jumping Short Kick", "Jumping Forward Kick", "Jumping Roundhouse Kick",
        "Block", "Jump", "Double Hit-Kick"
    ]);
});

test("punches need the punch technique, jumping ones also the maneuver Jump", () => {
    assert.deepEqual(comboChoices(actor({ punch: 1 })), ["Jab Punch", "Strong Punch", "Fierce Punch"]);
    assert.deepEqual(comboChoices(actor({ punch: 1 }, [maneuver("jump ")])), [
        "Jab Punch", "Strong Punch", "Fierce Punch",
        "Jumping Jab Punch", "Jumping Strong Punch", "Jumping Fierce Punch", "jump "
    ]);
    assert.deepEqual(comboChoices(actor({ punch: 0, grab: 3 })), ["Grab"]);
});

test("a maneuver named like a basic one is listed once, other item types are ignored", () => {
    const items = [maneuver("Block"), { name: "Sword", type: "weapon", system: {} }];
    assert.deepEqual(comboChoices(actor({ block: 1 }, items)), ["Block"]);
});

test("the two examples are shown as described", () => {
    assert.equal(comboText(combo("Block", "Jumping Roundhouse Kick", "Double Hit-Kick"), "dizzy"),
        "Block - Jumping Roundhouse Kick[+4] - Double Hit-Kick[+2]");
    assert.equal(comboText(combo("Short Kick", "Forward Kick", "", true), "dizzy"),
        "Short Kick - Forward Kick[+2] (dizzy)");
});

test("Block as second maneuver gives the third one +4, empty slots are skipped", () => {
    assert.equal(comboText(combo("Jab Punch", "Block", "Grab"), "dizzy"), "Jab Punch - Block[+2] - Grab[+4]");
    assert.equal(comboText(combo("Block", "", "Grab"), "dizzy"), "Block - Grab[+4]");
    assert.equal(comboText(combo(), "dizzy"), "");
});

test("the editor has three labelled boxes with an empty first line", () => {
    const slots = comboSlots(combo("Block"), ["Short Kick", "Block"], k => k);
    assert.deepEqual(slots.map(s => s.key), ["first", "second", "third"]);
    for (const slot of slots) assert.deepEqual(slot.options.map(o => o.value), ["", "Short Kick", "Block"]);
    assert.deepEqual(slots.map(s => s.options.find(o => o.selected).value), ["Block", "", ""]);
});

test("a stored maneuver that is no longer available stays selected instead of getting lost", () => {
    const [first, second] = comboSlots(combo("Kipp-Up"), ["Block"], k => k);
    assert.equal(first.options.find(o => o.selected).value, "Kipp-Up");
    assert.ok(!second.options.some(o => o.value === "Kipp-Up"));
});

test("rows are in sort order, a combo without maneuvers shows its name", () => {
    const item = (id, name, sort, system) => ({ id, name, sort, type: "combo", system });
    const rows = comboRows([item("b", "B", 20, combo()), item("a", "A", 10, combo("Block", "Grab")), maneuver("Jump")], "dizzy");
    assert.deepEqual(rows, [{ id: "a", text: "Block - Grab[+4]" }, { id: "b", text: "B" }]);
    assert.ok(nextComboSort([item("b", "B", 20, combo()), maneuver("x", false, 900)]) > 20);
    assert.ok(nextComboSort([item("b", "B", 20, combo())]) < 900);
});

test("data model, modifier and labels exist", () => {
    const schema = readJson("template.json");
    const lang = flatten(readJson("lang/en.json"));
    assert.deepEqual(schema.Item.combo, combo());
    assert.ok(schema.Item.types.includes("combo"));
    assert.ok(MODIFIERS.includes("noCombo"));
    assert.equal(lang["SFVTT.Maneuver.Modifier.noCombo"], "Cannot be added to a combo");
    assert.equal(lang["sf.combos"], "Combos (old)");
    for (const key of ["First", "Second", "Third", "Dizzy"]) assert.ok(lang[`SFVTT.Combo.${key}`], key);
});

test("both actor sheets show combo items below the old combos", () => {
    for (const file of ["templates/partials/character-sheet-combat.hbs", "templates/sheets/npc/main.hbs"]) {
        const src = read(file);
        assert.ok(src.indexOf("sheet-combos.hbs") > src.indexOf("system.combos.{{key}}"), file);
    }
    for (const file of ["modules/sheets/sfCharacterSheet.js", "modules/sheets/sfNpcSheet.js"]) {
        assert.match(read(file), /comboItems: combosOf\(/, file);
        assert.match(read(file), /\.\.\.comboActions/, file);
    }
    assert.match(read("sf_vtt.js"), /types: \["combo"\]/);
});
