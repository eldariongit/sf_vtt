// Maneuver list of the actor sheets: context and click actions. `this` in the actions is the sheet.

import { MANEUVER_TYPE, maneuverRows, moveManeuver, nextManeuverSort } from "../objects/maneuvers.js";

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
            { name: game.i18n.localize("SFVTT.Maneuver.New"), type: MANEUVER_TYPE, sort: nextManeuverSort(this.actor.items) }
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

const ROW = ".sheet-maneuver[data-item-id]";
const isBefore = (event, row) => {
    const box = row.getBoundingClientRect();
    return event.clientY < box.top + box.height / 2;
};

/**
 * Handles a maneuver dropped on an actor sheet; false if Foundry should handle the drop.
 * Own maneuvers move next to the row they are dropped on, all others are added at the end.
 */
export async function dropManeuver(sheet, event, item) {
    if (item.type !== MANEUVER_TYPE || !sheet.isEditable) return false;
    const actor = sheet.actor;

    if (item.parent?.uuid === actor.uuid) {
        const row = event.target.closest?.(ROW);
        if (!row) return true;
        const updates = moveManeuver(actor.items, item.id, row.dataset.itemId, isBefore(event, row));
        if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
        return true;
    }

    const data = item.toObject();
    delete data._id;
    data.sort = nextManeuverSort(actor.items);
    await actor.createEmbeddedDocuments("Item", [data]);
    return true;
}

/** Lets the rows be dragged and marks the place where the dragged maneuver would land. Call after every render. */
export function bindManeuverDrag(sheet) {
    const clear = () => sheet.element.querySelectorAll(ROW)
        .forEach(row => row.classList.remove("drop-before", "drop-after"));

    for (const row of sheet.element.querySelectorAll(`${ROW}[draggable="true"]`)) {
        row.addEventListener("dragstart", event => {
            const item = sheet.actor.items.get(row.dataset.itemId);
            if (!item) return;
            event.dataTransfer.setData("text/plain", JSON.stringify(item.toDragData()));
            event.dataTransfer.effectAllowed = "move";
        });
    }
    for (const row of sheet.element.querySelectorAll(ROW)) {
        row.addEventListener("dragover", event => {
            clear();
            row.classList.add(isBefore(event, row) ? "drop-before" : "drop-after");
        });
    }
    sheet.element.addEventListener("dragend", clear);
    sheet.element.addEventListener("drop", clear);
}
