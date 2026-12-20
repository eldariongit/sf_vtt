// Combo list of the actor sheets: context and click actions. `this` in the actions is the sheet.

import { COMBO_TYPE, comboRows, nextComboSort } from "../objects/combos.js";

const itemOf = (sheet, target) => sheet.actor.items.get(target.dataset.itemId);

/** Template context key `comboItems` for a character or NPC. */
export function combosOf(actor) {
    return comboRows(actor.items, game.i18n.localize("SFVTT.Combo.DizzyTag"));
}

export const comboActions = {
    openCombo(event, target) {
        itemOf(this, target)?.sheet.render(true);
    },

    async addCombo() {
        if (!this.isEditable) return;
        const [item] = await this.actor.createEmbeddedDocuments("Item", [
            { name: game.i18n.localize("SFVTT.Combo.New"), type: COMBO_TYPE, sort: nextComboSort(this.actor.items) }
        ]);
        item.sheet.render(true);
    },

    async deleteCombo(event, target) {
        if (!this.isEditable) return;
        const item = itemOf(this, target);
        if (!item) return;
        const confirmed = await foundry.applications.api.DialogV2.confirm({
            window: { title: game.i18n.localize("SFVTT.Combo.Delete") },
            content: `<p>${foundry.utils.escapeHTML(item.name)}</p>`
        });
        if (confirmed) await item.delete();
    }
};
