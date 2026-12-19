// Drag and drop of the item lists on the actor sheets.

import { MANEUVER_TYPE } from "../objects/maneuvers.js";
import { COMBO_TYPE } from "../objects/combos.js";
import { moveItem, nextSort } from "../objects/itemOrder.js";

// The row element of each sortable item type
const ROWS = {
    [MANEUVER_TYPE]: ".sheet-maneuver[data-item-id]",
    [COMBO_TYPE]: ".sheet-combo[data-item-id]"
};
const ALL_ROWS = Object.values(ROWS).join(", ");

const isBefore = (event, row) => {
    const box = row.getBoundingClientRect();
    return event.clientY < box.top + box.height / 2;
};

/**
 * Handles a maneuver or combo dropped on an actor sheet; false if Foundry should handle the drop.
 * Own items move next to the row they are dropped on, all others are added at the end.
 */
export async function dropSortedItem(sheet, event, item) {
    const selector = ROWS[item.type];
    if (!selector || !sheet.isEditable) return false;
    const actor = sheet.actor;

    if (item.parent?.uuid === actor.uuid) {
        const row = event.target.closest?.(selector);
        if (!row) return true;
        const updates = moveItem(actor.items, item.type, item.id, row.dataset.itemId, isBefore(event, row));
        if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
        return true;
    }

    const data = item.toObject();
    delete data._id;
    data.sort = nextSort(actor.items, item.type);
    await actor.createEmbeddedDocuments("Item", [data]);
    return true;
}

/** Lets the rows be dragged and marks the place where the dragged item would land. Call after every render. */
export function bindItemDrag(sheet) {
    const clear = () => sheet.element.querySelectorAll(ALL_ROWS)
        .forEach(row => row.classList.remove("drop-before", "drop-after"));

    for (const row of sheet.element.querySelectorAll(ALL_ROWS)) {
        if (row.getAttribute("draggable") === "true") {
            row.addEventListener("dragstart", event => {
                const item = sheet.actor.items.get(row.dataset.itemId);
                if (!item) return;
                event.dataTransfer.setData("text/plain", JSON.stringify(item.toDragData()));
                event.dataTransfer.effectAllowed = "move";
            });
        }
        row.addEventListener("dragover", event => {
            clear();
            row.classList.add(isBefore(event, row) ? "drop-before" : "drop-after");
        });
    }
    sheet.element.addEventListener("dragend", clear);
    sheet.element.addEventListener("drop", clear);
}
