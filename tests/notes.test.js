// Handlebars prefixes every output line of a partial with the indentation of a "{{> ...}}" call that
// stands alone on its line. That includes the line breaks inside a textarea value, so free form text
// gains leading spaces on each save. Any include chain leading to a textarea must not be indented.
import test from "node:test";
import assert from "node:assert/strict";
import { read, templateFiles, toRepoPath, stripHbsComments } from "./helpers.js";

const INCLUDE = /\{\{~?>\s*"([^"]+)"/g;

const sources = new Map(templateFiles().map(f => [f, stripHbsComments(read(f))]));
const includesOf = f => [...sources.get(f).matchAll(INCLUDE)].map(m => toRepoPath(m[1]));
const hasTextarea = f => sources.get(f).includes("<textarea") || includesOf(f).some(hasTextarea);

test("partials containing a textarea are never included with indentation", () => {
    const indented = [];
    for (const [file, src] of sources) {
        for (const line of src.split(/\r?\n/)) {
            const match = line.match(/^[ \t]+\{\{>\s*"([^"]+)"[^}]*\}\}[ \t]*$/);
            if (match && hasTextarea(toRepoPath(match[1]))) indented.push(`${file}: ${line.trim()}`);
        }
    }
    assert.deepEqual(indented, []);
});

for (const sheet of ["templates/sheets/character/main.hbs", "templates/sheets/npc/main.hbs"]) {
    test(`${sheet} offers the notes field`, () => {
        assert.ok(hasTextarea(sheet));
    });
}
