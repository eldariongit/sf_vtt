// Where things sit on the character sheet.
import test from "node:test";
import assert from "node:assert/strict";
import { read } from "./helpers.js";

const header = () => read("templates/sheets/character/header.hbs");
const background = () => read("templates/partials/character-sheet-background.hbs");
const field = name => `name="system.details.${name}"`;

test("stable, school, concept and signature are on the background tab, above the backgrounds", () => {
    const backgrounds = background().indexOf("sheet-backgrounds.hbs");
    for (const name of ["stable", "school", "concept", "signature"]) {
        assert.ok(!header().includes(field(name)), `${name} is still in the header`);
        const at = background().indexOf(field(name));
        assert.ok(at >= 0 && at < backgrounds, `${name} is not above the backgrounds`);
    }
    assert.ok(header().includes(field("style")));
});

test("each of the four fields has a full line", () => {
    assert.equal(background().match(/input-char-long/g)?.length, 4);
    assert.match(background(), /class="sheet-character-details2"/);
});

test("the attributes block is hidden on every tab but the first and second", () => {
    const main = read("templates/sheets/character/main.hbs");
    assert.match(main, /class="sheet-attribute-block"/);
    for (const file of ["sf_vtt.css", "less/character_sheet.less"]) {
        const rule = read(file).match(/:has\(([^{]*)\)\s*>\s*\.sheet-attribute-block\s*\{\s*display:\s*none;/);
        assert.ok(rule, `${file}: no rule hides the block`);
        assert.deepEqual([...rule[1].matchAll(/data-tab="(tab\d)"/g)].map(m => m[1]), ["tab3", "tab4", "tab5"], file);
    }
});

test("both actor sheets list maneuver items below the old maneuver fields", () => {
    for (const file of ["templates/partials/character-sheet-combat.hbs", "templates/sheets/npc/main.hbs"]) {
        const src = read(file);
        const oldList = src.indexOf("system.maneuvers.{{key}}.special");
        const newList = src.indexOf("sheet-maneuvers.hbs");
        const combos = src.indexOf("sf.combos");
        assert.ok(oldList > 0 && newList > oldList && newList < combos, file);
    }
    for (const file of ["modules/sheets/sfCharacterSheet.js", "modules/sheets/sfNpcSheet.js"]) {
        assert.match(read(file), /maneuverItems: maneuversOf\(/, file);
        assert.match(read(file), /\.\.\.maneuverActions/, file);
    }
});

test("read-only sheets show no border around their fields", () => {
    for (const file of ["sf_vtt.css", "less/character_sheet.less"]) {
        const rule = read(file).match(/textarea:disabled\s*\{([^}]*)\}/);
        assert.ok(rule, `${file}: no rule for disabled fields`);
        assert.match(rule[1], /border-color:\s*transparent/, file);
        assert.match(rule[1], /outline:\s*none/, file);
    }
});

test('the background level input stays white while it is edited', () => {
  for (const file of ['sf_vtt.css', 'less/character_sheet.less']) {
    const rule = read(file).match(/\.sheet-background-level\s*\{[^}]*\}/);
    assert.ok(rule, `${file}: rule missing`);
    assert.match(rule[0], /background-color:\s*#fff;/, file);
  }
});
