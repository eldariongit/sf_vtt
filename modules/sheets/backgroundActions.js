// Click actions of the background list, shared by both actor sheets. `this` is the sheet.

import { BACKGROUND_TYPE } from "../objects/backgrounds.js";
import { LIBRARY_ID } from "../objects/backgroundLibrary.js";

const itemOf = (sheet, target) => sheet.actor.items.get(target.dataset.itemId);

export const backgroundActions = {
    openBackground(event, target) {
        itemOf(this, target)?.sheet.render(true);
    },

    openBackgroundLibrary() {
        const library = game.packs.get(LIBRARY_ID);
        if (!library) return ui.notifications.warn(game.i18n.localize("SFVTT.Background.NoLibrary"));
        library.render(true);
    },

    async addBackground() {
        if (!this.isEditable) return;
        const [item] = await this.actor.createEmbeddedDocuments("Item", [
            { name: game.i18n.localize("SFVTT.Background.New"), type: BACKGROUND_TYPE }
        ]);
        item.sheet.render(true);
    },

    async setBackgroundLevel(event, target) {
        if (!this.isEditable) return;
        await itemOf(this, target)?.update({ "system.level": Number(target.dataset.level) });
    },

    async deleteBackground(event, target) {
        if (!this.isEditable) return;
        const item = itemOf(this, target);
        if (!item) return;
        const confirmed = await foundry.applications.api.DialogV2.confirm({
            window: { title: game.i18n.localize("SFVTT.Background.Delete") },
            content: `<p>${foundry.utils.escapeHTML(item.name)}</p>`
        });
        if (confirmed) await item.delete();
    }
};
