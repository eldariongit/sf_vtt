// Rule backgrounds bring their own icons, also into a library and onto actors that already exist.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { RULE_BACKGROUNDS, ensureBackgroundLibrary } from "../modules/objects/backgroundLibrary.js";
import { setUpBackgrounds } from "../modules/objects/backgroundMigration.js";

const DEFAULT = "icons/svg/item-bag.svg";
const ALLIES = "systems/sf_vtt/assets/icons/allies.png";

const doc = (id, name, img, type = "background") => ({ id, name, img, type, system: { level: 1, descriptions: {} } });

function mockFoundry({ library = [], actorItems = [] } = {}) {
    const calls = { created: [], library: [], actor: [] };
    const actor = {
        name: "Ryu",
        system: {},
        items: actorItems,
        getFlag: () => true,
        updateEmbeddedDocuments: async (_, updates) => calls.actor.push(...updates)
    };
    const pack = {
        collection: "world.sf-backgrounds",
        getIndex: async () => ({ size: library.length }),
        getDocuments: async () => library
    };
    globalThis.game = {
        packs: new Map([["world.sf-backgrounds", pack]]),
        users: { activeGM: { isSelf: true } },
        actors: [actor],
        scenes: [],
        i18n: { localize: key => key }
    };
    globalThis.Item = {
        createDocuments: async data => calls.created.push(...data),
        updateDocuments: async (updates, options) => {
            assert.equal(options.pack, pack.collection);
            calls.library.push(...updates);
        }
    };
    return calls;
}

test("a new library is filled with the icons", async () => {
    const calls = mockFoundry();
    await ensureBackgroundLibrary();
    assert.deepEqual(calls.created.map(i => i.img), RULE_BACKGROUNDS.map(b => b.img));
});

test("default icons in the library are replaced, chosen icons are kept", async () => {
    const calls = mockFoundry({ library: [doc("a", "Allies", DEFAULT), doc("b", "Backing", "my/own.png"), doc("c", "Homebrew", DEFAULT)] });
    await setUpBackgrounds();
    assert.deepEqual(calls.library, [{ _id: "a", img: ALLIES }]);
});

test("backgrounds already on actors take over the library icon", async () => {
    const calls = mockFoundry({
        library: [doc("a", "Allies", DEFAULT), doc("h", "Homebrew", "my/own.png")],
        actorItems: [doc("1", "Allies", DEFAULT), doc("2", "Homebrew", DEFAULT), doc("3", "Allies", "my/other.png"), doc("4", "Allies", DEFAULT, "weapon")]
    });
    await setUpBackgrounds();
    assert.deepEqual(calls.actor, [{ _id: "1", img: ALLIES }, { _id: "2", img: "my/own.png" }]);
});

test("every icon shipped with the system exists", () => {
    for (const { name, img } of RULE_BACKGROUNDS) {
        if (img.startsWith("systems/sf_vtt/")) assert.ok(existsSync(img.replace("systems/sf_vtt/", "")), `${name}: ${img}`);
    }
});
