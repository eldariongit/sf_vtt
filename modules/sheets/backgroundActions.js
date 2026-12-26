// Click actions of the background list, shared by both actor sheets. `this` is the sheet.

import { BACKGROUND_TYPE, MAX_LEVEL } from "../objects/backgrounds.js";
import { LIBRARY_ID } from "../objects/backgroundLibrary.js";

const itemOf = (sheet, target) => sheet.actor.items.get(target.dataset.itemId);

// The list is locked when a sheet is opened, so that a stray click changes nothing
const canChange = sheet => sheet.isEditable && !!sheet._backgroundsUnlocked;

/** True if the dropped item is a background and the list is locked. */
export function refuseBackgroundDrop(sheet, item) {
    if (item.type !== BACKGROUND_TYPE || !sheet.isEditable || canChange(sheet)) return false;
    ui.notifications.warn(game.i18n.localize("SFVTT.Background.Locked"));
    return true;
}

/** The level fields of the sheet with digits. They are no form fields, the level lives on the item. */
export function bindBackgroundLevels(sheet) {
    for (const input of sheet.element.querySelectorAll("input.sheet-background-level")) {
        input.addEventListener("change", event => {
            event.stopPropagation(); // not a change of the actor form
            const level = Math.min(MAX_LEVEL, Math.max(1, Math.trunc(Number(input.value)) || 1));
            backgroundActions.setBackgroundLevel.call(sheet, event, { dataset: { itemId: input.dataset.itemId, level } });
        });
    }
}

export const backgroundActions = {
    toggleBackgroundLock() {
        if (!this.isEditable) return;
        this._backgroundsUnlocked = !this._backgroundsUnlocked;
        this.render();
    },

    openBackground(event, target) {
        if (!canChange(this)) return;
        itemOf(this, target)?.sheet.render(true);
    },

    openBackgroundLibrary() {
        const library = game.packs.get(LIBRARY_ID);
        if (!library) return ui.notifications.warn(game.i18n.localize("SFVTT.Background.NoLibrary"));
        library.render(true);
    },

    async addBackground() {
        if (!canChange(this)) return;
        const [item] = await this.actor.createEmbeddedDocuments("Item", [
            { name: game.i18n.localize("SFVTT.Background.New"), type: BACKGROUND_TYPE }
        ]);
        item.sheet.render(true);
    },

    async setBackgroundLevel(event, target) {
        if (!canChange(this)) return;
        await itemOf(this, target)?.update({ "system.level": Number(target.dataset.level) });
    },

    async deleteBackground(event, target) {
        if (!canChange(this)) return;
        const item = itemOf(this, target);
        if (!item) return;
        const confirmed = await foundry.applications.api.DialogV2.confirm({
            window: { title: game.i18n.localize("SFVTT.Background.Delete") },
            content: `<p>${foundry.utils.escapeHTML(item.name)}</p>`
        });
        if (confirmed) await item.delete();
    }
};
