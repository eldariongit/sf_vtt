// Order of the item lists on the actor sheets (maneuvers, combos). Pure helpers, no Foundry globals.

const SORT_STEP = 10;
const num = value => Number(value) || 0;

/** The items of one type in the order of the sheet: by their sort value, equal values by name. */
export function orderItems(items, type) {
    return [...items]
        .filter(item => item.type === type)
        .sort((a, b) => num(a.sort) - num(b.sort) || a.name.localeCompare(b.name));
}

/** Sort value that puts a new item behind all others of its type. */
export function nextSort(items, type) {
    return Math.max(0, ...orderItems(items, type).map(item => num(item.sort))) + SORT_STEP;
}

/**
 * Moves one item next to another one of the same type. Returns the updates ({ _id, sort }) that
 * number the list in the new order; empty if nothing changes.
 */
export function moveItem(items, type, id, targetId, before) {
    const ordered = orderItems(items, type);
    const moved = ordered.find(item => item.id === id);
    if (!moved || id === targetId || !ordered.some(item => item.id === targetId)) return [];

    const rest = ordered.filter(item => item !== moved);
    const at = rest.findIndex(item => item.id === targetId) + (before ? 0 : 1);
    const result = [...rest.slice(0, at), moved, ...rest.slice(at)];
    if (result.every((item, index) => item === ordered[index])) return [];

    return result
        .map((item, index) => ({ item, sort: (index + 1) * SORT_STEP }))
        .filter(({ item, sort }) => num(item.sort) !== sort)
        .map(({ item, sort }) => ({ _id: item.id, sort }));
}
