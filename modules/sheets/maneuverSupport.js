// Maneuver list of the actor sheets: context and click actions. `this` in the actions is the sheet.

import { MANEUVER_TYPE, maneuverRows } from "../objects/maneuvers.js";
import { nextSort } from "../objects/itemOrder.js";

const itemOf = (sheet, target) => sheet.actor.items.get(target.dataset.itemId);

/** Template context key `maneuverItems` for a character or NPC. */
export function maneuversOf(actor) {
    const localize = key => game.i18n.localize(key);
    const modifierLabel = key => localize(`SFVTT.Maneuver.Modifier.${key}`);
    return maneuverRows(actor.items, actor.system, modifierLabel, localize("SFVTT.Maneuver.System"));
}

export const maneuverActions = {
    openManeuver(event, target) {
        itemOf(this, target)?.sheet.render(true);
    },

    async addManeuver() {
        if (!this.isEditable) return;
        const [item] = await this.actor.createEmbeddedDocuments("Item", [
            { name: game.i18n.localize("SFVTT.Maneuver.New"), type: MANEUVER_TYPE, sort: nextSort(this.actor.items, MANEUVER_TYPE) }
        ]);
        item.sheet.render(true);
    },

    async deleteManeuver(event, target) {
        if (!this.isEditable) return;
        const item = itemOf(this, target);
        if (!item) return;
        const confirmed = await foundry.applications.api.DialogV2.confirm({
            window: { title: game.i18n.localize("SFVTT.Maneuver.Delete") },
            content: `<p>${foundry.utils.escapeHTML(item.name)}</p>`
        });
        if (confirmed) await item.delete();
    }
};
