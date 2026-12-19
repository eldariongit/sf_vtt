// Maneuver items: what the values add up to and how they are shown on the sheets.
import test from "node:test";
import assert from "node:assert/strict";
import {
    MODIFIERS, TECHNIQUES, DAMAGE_BACKGROUNDS, MOVE_BASES,
    maneuverStats, maneuverTags, maneuverTooltip, maneuverRows, maneuverOptions
} from "../modules/objects/maneuvers.js";
import { readJson, flatten } from "./helpers.js";

const schema = readJson("template.json");
const lang = flatten(readJson("lang/en.json"));

const actor = {
    attributes: { dexterity: { value: 4 }, wits: { value: 3 }, strength: { value: 5 }, intelligence: { value: 2 } },
    techniques: { punch: { value: 3 }, kick: { value: 1 }, athletics: { value: 2 } }
};
const maneuver = (overrides = {}) => ({
    speed: { attribute: "", fixed: 0 },
    damage: { attribute: "", bonus: "", fixed: 0 },
    move: { base: "none", fixed: 0 },
    modifiers: {},
    cost: { chi: 0, willpower: 0 },
    description: "", rules: "",
    ...overrides
});

test("speed is dexterity or wits plus the fixed value, or just the fixed value", () => {
    assert.equal(maneuverStats(maneuver({ speed: { attribute: "dexterity", fixed: 2 } }), actor).speed, 6);
    assert.equal(maneuverStats(maneuver({ speed: { attribute: "wits", fixed: -1 } }), actor).speed, 2);
    assert.equal(maneuverStats(maneuver({ speed: { attribute: "", fixed: 3 } }), actor).speed, 3);
});

test("damage is attribute + technique + fixed value", () => {
    const damage = { attribute: "strength", bonus: "technique:punch", fixed: -1 };
    assert.equal(maneuverStats(maneuver({ damage }), actor).damage, 7);
});

test("damage can use a background level instead of a technique", () => {
    const damage = { attribute: "strength", bonus: "background:Animal Hybrid", fixed: 0 };
    assert.equal(maneuverStats(maneuver({ damage }), actor, new Map([["Animal Hybrid", 3]])).damage, 8);
    assert.equal(maneuverStats(maneuver({ damage }), actor, new Map()).damage, 5, "character without the background");
});

test("a technique the character does not have counts as 0", () => {
    const damage = { attribute: "strength", bonus: "technique:sword", fixed: 0 };
    assert.equal(maneuverStats(maneuver({ damage }), actor).damage, 5);
});

test("a maneuver without any damage setting does no damage", () => {
    assert.equal(maneuverStats(maneuver(), actor).damage, null);
    assert.equal(maneuverStats(maneuver({ damage: { attribute: "", bonus: "", fixed: 0 } }), actor).damage, null);
    assert.equal(maneuverStats(maneuver({ damage: { attribute: "", bonus: "", fixed: 2 } }), actor).damage, 2);
});

test("move is athletics or none/one/two, plus the fixed value", () => {
    const move = (base, fixed = 0) => maneuverStats(maneuver({ move: { base, fixed } }), actor).move;
    assert.equal(move("athletics"), 2);
    assert.equal(move("athletics", 1), 3);
    assert.equal(move("none"), 0);
    assert.equal(move("one"), 1);
    assert.equal(move("two", 1), 3);
});

test("values saved as text (from select boxes) are added as numbers", () => {
    const stats = maneuverStats(maneuver({ speed: { attribute: "dexterity", fixed: "2" } }), actor);
    assert.equal(stats.speed, 6);
});

test("cost and modifiers become the short list shown on the sheet", () => {
    const label = key => key;
    const system = maneuver({ cost: { chi: 1, willpower: "1" }, modifiers: { aerial: true, knockback: false, knockdown: true } });
    assert.deepEqual(maneuverTags(system, label), ["1C", "1W", "aerial", "knockdown"]);
    assert.deepEqual(maneuverTags(maneuver({ cost: { chi: 2, willpower: 0 } }), label), ["2C"]);
    assert.deepEqual(maneuverTags(maneuver({ cost: { chi: 0, willpower: 2 } }), label), ["2W"]);
    assert.deepEqual(maneuverTags(maneuver(), label), []);
});

test("modifiers are listed in the order of the rules", () => {
    const all = Object.fromEntries(MODIFIERS.map(key => [key, true]));
    assert.deepEqual(maneuverTags(maneuver({ modifiers: all }), k => k), MODIFIERS);
});

test("the tooltip shows description and system, escaped, and is empty if both are", () => {
    assert.equal(maneuverTooltip(maneuver(), "System"), "");
    const html = maneuverTooltip(maneuver({ description: "A <b>fast</b> kick\nsecond line", rules: "Roll & win" }), "System");
    assert.ok(html.includes("A &lt;b&gt;fast&lt;/b&gt; kick<br>second line"), html);
    assert.ok(html.includes("Roll &amp; win"));
    assert.ok(html.includes("System"));
    assert.ok(!maneuverTooltip(maneuver({ description: "only text" }), "System").includes("System"));
});

test("rows combine name, values, tags and tooltip, and use the actor's backgrounds", () => {
    const item = (id, name, type, system) => ({ id, name, type, system });
    const items = [
        item("2", "Roundhouse", "maneuver", maneuver({ speed: { attribute: "dexterity", fixed: 1 }, damage: { attribute: "strength", bonus: "background:Elemental", fixed: 0 }, cost: { chi: 1, willpower: 0 }, rules: "Rules" })),
        item("1", "Jab", "maneuver", maneuver({ move: { base: "athletics", fixed: 0 } })),
        item("b", "Elemental", "background", { level: 2 }),
        item("w", "Sword", "weapon", {})
    ];
    const rows = maneuverRows(items, actor, k => k, "System");
    assert.deepEqual(rows.map(r => r.name), ["Jab", "Roundhouse"]);
    assert.deepEqual(rows[0], { id: "1", name: "Jab", speed: 0, damage: "–", move: 2, tags: "", tooltip: "" });
    assert.equal(rows[1].speed, 5);
    assert.equal(rows[1].damage, 7);
    assert.equal(rows[1].tags, "1C");
    assert.ok(rows[1].tooltip.includes("Rules"));
});

test("the editor options mark the stored choices as selected", () => {
    const system = maneuver({
        speed: { attribute: "wits", fixed: 0 },
        damage: { attribute: "", bonus: "technique:kick", fixed: 0 },
        move: { base: "athletics", fixed: 0 },
        modifiers: { aerial: true },
        cost: { chi: 2, willpower: 1 }
    });
    const options = maneuverOptions(system, key => key);
    const selected = list => list.filter(o => o.selected).map(o => o.value);
    assert.deepEqual(selected(options.speedAttributes), ["wits"]);
    assert.deepEqual(selected(options.damageAttributes), [""]);
    assert.deepEqual(selected(options.damageTechniques), ["technique:kick"]);
    assert.deepEqual(selected(options.damageBackgrounds), []);
    assert.deepEqual(selected(options.moveBases), ["athletics"]);
    assert.deepEqual(selected(options.chiCosts), ["2"]);
    assert.deepEqual(selected(options.willpowerCosts), ["1"]);
    assert.deepEqual(options.modifiers.filter(m => m.checked).map(m => m.key), ["aerial"]);
    assert.equal(options.modifiers.length, MODIFIERS.length);
});

test("an empty damage choice is selected when nothing is stored", () => {
    const options = maneuverOptions(maneuver(), key => key);
    assert.equal(options.damageNoBonusSelected, true);
});

test("technique list matches the character, background list is the agreed one", () => {
    assert.deepEqual(TECHNIQUES, Object.keys(schema.Actor.Fighter.techniques));
    assert.deepEqual(DAMAGE_BACKGROUNDS, ["Animal Hybrid", "Elemental"]);
    assert.deepEqual(Object.keys(MOVE_BASES), ["athletics", "none", "one", "two"]);
});

test("template.json knows the maneuver item with all modifiers", () => {
    assert.ok(schema.Item.types.includes("maneuver"));
    assert.deepEqual(Object.keys(schema.Item.maneuver.modifiers), MODIFIERS);
});

test("every label used for maneuvers exists in lang/en.json", () => {
    const keys = [
        ...MODIFIERS.map(k => `SFVTT.Maneuver.Modifier.${k}`),
        ...Object.keys(MOVE_BASES).filter(k => k !== "athletics").map(k => `SFVTT.Maneuver.Move.${k}`),
        ...["dexterity", "wits", "strength", "intelligence"].map(k => `sf.attributes.${k}`),
        ...TECHNIQUES.map(k => `sf.techniques.${k}`)
    ];
    assert.deepEqual(keys.filter(k => !(k in lang)), []);
});
