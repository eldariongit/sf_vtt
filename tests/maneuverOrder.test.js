// Order of the maneuver items on the sheets: free by drag and drop, new ones at the end.
import test from "node:test";
import assert from "node:assert/strict";
import { maneuverRows } from "../modules/objects/maneuvers.js";
import { comboRows } from "../modules/objects/combos.js";
import { orderItems, nextSort, moveItem } from "../modules/objects/itemOrder.js";
import { dropSortedItem } from "../modules/sheets/itemSorting.js";
import { read } from "./helpers.js";

const item = (id, name, sort = 0, type = "maneuver") => ({ id, name, sort, type, system: {} });
const ids = items => items.map(i => i.id);
const orderManeuvers = items => orderItems(items, "maneuver");
const nextManeuverSort = items => nextSort(items, "maneuver");
const moveManeuver = (items, ...args) => moveItem(items, "maneuver", ...args);
const dropManeuver = dropSortedItem;

test("maneuvers are listed by their sort value, equal values fall back to the name", () => {
    const items = [item("c", "Zed", 20), item("a", "Beta"), item("b", "Alpha"), item("d", "Mid", 10), item("w", "Sword", 0, "weapon")];
    assert.deepEqual(ids(orderManeuvers(items)), ["b", "a", "d", "c"]);
    assert.deepEqual(maneuverRows(items, {}, k => k, "System").map(r => r.id), ["b", "a", "d", "c"]);
});

test("a new maneuver goes behind all others, also behind old ones that all have 0", () => {
    const old = [item("a", "A"), item("b", "B")];
    const next = nextManeuverSort(old);
    assert.ok(next > 0);
    assert.deepEqual(ids(orderManeuvers([...old, item("n", "A first", next)])), ["a", "b", "n"]);
    assert.ok(nextManeuverSort([]) > 0);
    assert.ok(nextManeuverSort([item("x", "X", 500), item("w", "W", 9e9, "weapon")]) > 500, "other item types do not count");
});

test("moving a maneuver renumbers the list in the new order", () => {
    const items = [item("a", "A"), item("b", "B"), item("c", "C"), item("d", "D")];
    const apply = updates => items.map(i => ({ ...i, sort: updates.find(u => u._id === i.id)?.sort ?? i.sort }));
    assert.deepEqual(ids(orderManeuvers(apply(moveManeuver(items, "d", "b", true)))), ["a", "d", "b", "c"]);
    assert.deepEqual(ids(orderManeuvers(apply(moveManeuver(items, "a", "c", false)))), ["b", "c", "a", "d"]);
    assert.deepEqual(ids(orderManeuvers(apply(moveManeuver(items, "b", "a", true)))), ["b", "a", "c", "d"]);
    assert.deepEqual(ids(orderManeuvers(apply(moveManeuver(items, "c", "d", false)))), ["a", "b", "d", "c"]);
});

test("dropping on itself or next to the same place changes nothing", () => {
    const items = [item("a", "A", 10), item("b", "B", 20), item("c", "C", 30)];
    assert.deepEqual(moveManeuver(items, "b", "b", true), []);
    assert.deepEqual(moveManeuver(items, "b", "c", true), []);
    assert.deepEqual(moveManeuver(items, "b", "a", false), []);
    assert.deepEqual(moveManeuver(items, "x", "a", true), []);
    assert.deepEqual(moveManeuver(items, "a", "x", true), []);
});

function sheetWith(existing, { editable = true } = {}) {
    const calls = { updated: null, created: null };
    const actor = {
        uuid: "Actor.me",
        items: existing,
        updateEmbeddedDocuments: async (_, updates) => { calls.updated = updates; },
        createEmbeddedDocuments: async (_, data) => { calls.created = data; }
    };
    return { sheet: { actor, isEditable: editable }, calls, actor };
}
const dropOn = (rowId, clientY) => ({
    clientY,
    target: { closest: () => (rowId ? { dataset: { itemId: rowId }, getBoundingClientRect: () => ({ top: 100, height: 20 }) } : null) }
});

test("dropping an own maneuver on a row moves it above or below that row", async () => {
    const items = [item("a", "A"), item("b", "B"), item("c", "C")];
    const { sheet, calls, actor } = sheetWith(items);
    const dragged = { ...items[2], parent: actor };

    assert.equal(await dropManeuver(sheet, dropOn("a", 105), dragged), true);
    const after = items.map(i => ({ ...i, sort: calls.updated.find(u => u._id === i.id)?.sort ?? i.sort }));
    assert.deepEqual(ids(orderManeuvers(after)), ["c", "a", "b"]);

    calls.updated = null;
    await dropManeuver(sheet, dropOn("a", 115), dragged);
    const below = items.map(i => ({ ...i, sort: calls.updated.find(u => u._id === i.id)?.sort ?? i.sort }));
    assert.deepEqual(ids(orderManeuvers(below)), ["a", "c", "b"]);
});

test("dropping an own maneuver beside the list does nothing, but is handled", async () => {
    const items = [item("a", "A"), item("b", "B")];
    const { sheet, calls, actor } = sheetWith(items);
    assert.equal(await dropManeuver(sheet, dropOn(null, 0), { ...items[0], parent: actor }), true);
    assert.equal(calls.updated, null);
});

test("a maneuver from a compendium or another actor is added at the last position", async () => {
    const items = [item("a", "A", 50), item("b", "B", 10)];
    const { sheet, calls } = sheetWith(items);
    const foreign = { ...item("f", "Fireball"), parent: null, toObject: () => ({ _id: "f", name: "Fireball", type: "maneuver", sort: 0 }) };
    assert.equal(await dropManeuver(sheet, dropOn("b", 100), foreign), true);
    const [data] = calls.created;
    assert.equal(data.name, "Fireball");
    assert.equal(data._id, undefined);
    assert.ok(data.sort > 50);
});

test("other item types, and sheets that cannot be edited, are left to Foundry", async () => {
    const { sheet, calls } = sheetWith([]);
    assert.equal(await dropManeuver(sheet, dropOn(null, 0), item("b", "Bg", 0, "background")), false);
    const readOnly = sheetWith([], { editable: false });
    assert.equal(await dropManeuver(readOnly.sheet, dropOn(null, 0), item("m", "M")), false);
    assert.equal(calls.created, null);
});

test("both actor sheets hand drops and dragging to the maneuver support", () => {
    for (const file of ["modules/sheets/sfCharacterSheet.js", "modules/sheets/sfNpcSheet.js"]) {
        assert.match(read(file), /_onDropItem\(event, item\)[\s\S]*dropSortedItem\(this, event, item\)[\s\S]*super\._onDropItem/, file);
        assert.match(read(file), /bindItemDrag\(this\)/, file);
    }
});

test("rows can be grabbed only on editable sheets, and they know their item", () => {
    const row = read("templates/partials/sheet-maneuvers.hbs").match(/<div class="sheet-maneuver [^>]*>/)[0];
    assert.match(row, /data-item-id="\{\{maneuver\.id\}\}"/);
    assert.match(row, /draggable="\{\{#if @root\.editable\}\}true\{\{else\}\}false\{\{\/if\}\}"/);
});

const combo = (id, sort = 0) => ({ ...item(id, id, sort, "combo"), system: {} });

test("combos move among combos only", async () => {
    const items = [combo("x", 10), combo("y", 20), item("m", "M", 5)];
    const { sheet, calls, actor } = sheetWith(items);
    assert.equal(await dropSortedItem(sheet, dropOn("x", 101), { ...items[1], parent: actor }), true);
    assert.deepEqual(calls.updated, [{ _id: "y", sort: 10 }, { _id: "x", sort: 20 }]);
    assert.deepEqual(comboRows([combo("b", 20), combo("a", 30)], "dizzy").map(r => r.id), ["b", "a"]);
});

test("a combo from a compendium or another actor is added at the last position", async () => {
    const { sheet, calls } = sheetWith([combo("x", 70), item("m", "M", 900)]);
    const foreign = { ...combo("f"), parent: null, toObject: () => ({ _id: "f", type: "combo", sort: 0 }) };
    assert.equal(await dropSortedItem(sheet, dropOn(null, 0), foreign), true);
    assert.deepEqual(calls.created, [{ type: "combo", sort: 80 }]);
});

test("each list only takes drops on its own rows", async () => {
    const items = [combo("x", 10), combo("y", 20)];
    const { sheet, actor } = sheetWith(items);
    const selectors = [];
    const event = { clientY: 0, target: { closest: selector => { selectors.push(selector); return null; } } };
    await dropSortedItem(sheet, event, { ...items[0], parent: actor });
    await dropSortedItem(sheet, event, { ...item("m", "M"), parent: actor });
    assert.deepEqual(selectors, [".sheet-combo[data-item-id]", ".sheet-maneuver[data-item-id]"]);
});

test("combo rows can be grabbed like maneuver rows", () => {
    const row = read("templates/partials/sheet-combos.hbs").match(/<div class="sheet-combo [^>]*>/)[0];
    assert.match(row, /data-item-id="\{\{combo\.id\}\}"/);
    assert.match(row, /draggable="\{\{#if @root\.editable\}\}true\{\{else\}\}false\{\{\/if\}\}"/);
});
