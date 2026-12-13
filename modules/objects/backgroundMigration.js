// One-time port of the old actor fields to background items. The old fields are kept as a backup.

import { BACKGROUND_TYPE, legacyBackgrounds, planMigration } from "./backgrounds.js";
import { ensureBackgroundLibrary } from "./backgroundLibrary.js";

const FLAG = "backgroundsMigrated";

async function migrateActor(actor, library) {
    const legacy = legacyBackgrounds(actor.system, game.i18n.localize("SFVTT.Background.Unnamed"));
    const existing = actor.items
        .filter(i => i.type === BACKGROUND_TYPE)
        .map(i => ({ id: i.id, name: i.name, level: i.system.level }));
    const { create, update } = planMigration(legacy, existing);

    if (create.length) {
        await actor.createEmbeddedDocuments("Item", create.map(({ name, level }) => ({
            name,
            type: BACKGROUND_TYPE,
            system: { level, descriptions: library.find(i => i.name === name)?.system.descriptions ?? {} }
        })));
    }
    if (update.length) await actor.updateEmbeddedDocuments("Item", update);
    await actor.setFlag("sf_vtt", FLAG, true);
    console.log("DEBUG: backgrounds migrated", actor.name, { created: create.length, updated: update.length });
}

/** Runs on the active GM's client only. */
export async function setUpBackgrounds() {
    if (!game.users.activeGM?.isSelf) return;
    const library = await (await ensureBackgroundLibrary()).getDocuments();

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
}
