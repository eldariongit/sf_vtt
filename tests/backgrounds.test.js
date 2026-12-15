// Backgrounds are items. These are the rules for porting the old actor fields and for showing them.
import test from "node:test";
import assert from "node:assert/strict";
import { legacyBackgrounds, planMigration, backgroundRows } from "../modules/objects/backgrounds.js";
import { RULE_BACKGROUNDS } from "../modules/objects/backgroundLibrary.js";

const old = (name, value) => ({ name, value, max: 5 });

test("entries with level 0 are dropped, with or without a name", () => {
    const system = { backgrounds: { background1: old("", 0), background2: old("Fame", 0), background3: old("Allies", 2) } };
    assert.deepEqual(legacyBackgrounds(system, "Unnamed"), [{ name: "Allies", level: 2 }]);
});

test("a level without a name is kept, and levels are limited to 5", () => {
    const system = { backgrounds: { background7: old("  ", 3), background8: old(" Staff ", 9) } };
    assert.deepEqual(legacyBackgrounds(system, "Unnamed"), [{ name: "Unnamed 7", level: 3 }, { name: "Staff", level: 5 }]);
});

test("migrating twice does not duplicate items, and a differing level updates the item", () => {
    const legacy = [{ name: "Allies", level: 2 }, { name: "Fame", level: 4 }, { name: "Staff", level: 1 }];
    const existing = [{ id: "a", name: "Allies", level: 2 }, { id: "f", name: "Fame", level: 1 }];
    assert.deepEqual(planMigration(legacy, existing), {
        create: [{ name: "Staff", level: 1 }],
        update: [{ _id: "f", "system.level": 4 }]
    });
});

test("rows show filled dots up to the level and the description of that level as tooltip", () => {
    const item = (id, name, level) => ({ id, name, system: { level, descriptions: { level1: "one", level3: "three" } } });
    const rows = backgroundRows([item("b", "Fame", 3), item("a", "Allies", 2)]);
    assert.deepEqual(rows.map(r => r.name), ["Allies", "Fame"]);
    assert.deepEqual(rows[1].dots.map(d => d.filled), [true, true, true, false, false]);
    assert.equal(rows[1].tooltip, "three");
    assert.equal(rows[0].tooltip, "");
});

test("every rule background has a unique name and five short descriptions", () => {
    assert.equal(new Set(RULE_BACKGROUNDS.map(b => b.name)).size, RULE_BACKGROUNDS.length);
    for (const { name, descriptions } of RULE_BACKGROUNDS) {
        assert.equal(descriptions.length, 5, name);
        for (const line of descriptions) assert.ok(line.length > 0 && line.length <= 80, `${name}: ${line}`);
    }
});

test("the information is added to the name in parentheses, never as empty parentheses", () => {
    const item = (id, name, info) => ({ id, name, system: { level: 1, info, descriptions: {} } });
    const rows = backgroundRows([item("a", "Backing", "Shadaloo"), item("b", "Fame", ""), item("c", "Staff", "   "), item("d", "Sensei", undefined)]);
    assert.deepEqual(rows.map(r => r.label), ["Backing (Shadaloo)", "Fame", "Sensei", "Staff"]);
    assert.deepEqual(rows.map(r => r.name), ["Backing", "Fame", "Sensei", "Staff"]);
});
