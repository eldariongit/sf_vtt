// One-time port of the old actor fields to background items. The old fields are kept as a backup.

import { BACKGROUND_TYPE, legacyBackgrounds, planIcons, planMigration } from "./backgrounds.js";
import { RULE_BACKGROUNDS, ensureBackgroundLibrary } from "./backgroundLibrary.js";

const FLAG = "backgroundsMigrated";

async function migrateActor(actor, library) {
    const legacy = legacyBackgrounds(actor.system, game.i18n.localize("SFVTT.Background.Unnamed"));
    const existing = actor.items
        .filter(i => i.type === BACKGROUND_TYPE)
        .map(i => ({ id: i.id, name: i.name, level: i.system.level }));
    const { create, update } = planMigration(legacy, existing);

    if (create.length) {
        await actor.createEmbeddedDocuments("Item", create.map(({ name, level }) => {
            const entry = library.find(i => i.name === name);
            return { name, img: entry?.img, type: BACKGROUND_TYPE, system: { level, descriptions: entry?.system.descriptions ?? {} } };
        }));
    }
    if (update.length) await actor.updateEmbeddedDocuments("Item", update);
    await actor.setFlag("sf_vtt", FLAG, true);
    console.log("DEBUG: backgrounds migrated", actor.name, { created: create.length, updated: update.length });
}

/** Libraries and actors created before an icon existed still show the default one. */
async function updateIcons(pack, library) {
    const ruleIcons = new Map(RULE_BACKGROUNDS.map(b => [b.name, b.img]));
    const updates = planIcons(library, ruleIcons);
    if (updates.length && !pack.locked) await Item.updateDocuments(updates, { pack: pack.collection });

    // Actors take the library's icon, so the GM's own icons count too
    const icons = new Map(library.map(i => [i.name, updates.find(u => u._id === i.id)?.img ?? i.img]));
    for (const actor of game.actors) {
        const owned = planIcons(actor.items.filter(i => i.type === BACKGROUND_TYPE), icons);
        if (owned.length) await actor.updateEmbeddedDocuments("Item", owned);
    }
}

/** Runs on the active GM's client only. */
export async function setUpBackgrounds() {
    if (!game.users.activeGM?.isSelf) return;
    const pack = await ensureBackgroundLibrary();
    const library = await pack.getDocuments();

    // Base actors first: unlinked tokens inherit their items
    const pending = game.actors.filter(a => !a.getFlag("sf_vtt", FLAG));
    for (const actor of pending) await migrateActor(actor, library);

    // Unlinked tokens only need work if they have their own values in the old fields
    for (const scene of game.scenes) {
        for (const token of scene.tokens) {
            if (token.actorLink || !token.actor || !token.delta?._source?.system?.backgrounds) continue;
            if (token.delta._source.flags?.sf_vtt?.[FLAG]) continue;
            await migrateActor(token.actor, library);
        }
    }

    await updateIcons(pack, library);
}
