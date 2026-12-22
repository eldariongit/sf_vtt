// Backgrounds are items of type "background". Pure helpers, no Foundry globals.

export const BACKGROUND_TYPE = "background";
export const MAX_LEVEL = 5;
// Foundry's icon for items without an own one
export const DEFAULT_ICON = "icons/svg/item-bag.svg";

export const clampLevel = level => Math.min(MAX_LEVEL, Math.max(1, Math.trunc(level) || 1));

/** Reads the old actor fields background1..10. Level 0 means "does not have it". */
export function legacyBackgrounds(system, unnamedLabel) {
    return Object.entries(system.backgrounds ?? {})
        .filter(([, old]) => Number(old.value) > 0)
        .map(([key, old]) => ({
            name: String(old.name ?? "").trim() || `${unnamedLabel} ${key.replace(/\D/g, "")}`,
            level: clampLevel(Number(old.value))
        }));
}

/** What has to happen so that the existing items match the old fields. Matches by name. */
export function planMigration(legacy, existing) {
    const create = [];
    const update = [];
    for (const entry of legacy) {
        const item = existing.find(e => e.name === entry.name);
        if (!item) create.push(entry);
        else if (item.level !== entry.level) update.push({ _id: item.id, "system.level": entry.level });
    }
    return { create, update };
}

/** Updates for items that still have the default icon; icons maps item names to images. */
export function planIcons(items, icons) {
    return items
        .filter(item => item.img === DEFAULT_ICON)
        .map(item => ({ _id: item.id, img: icons.get(item.name) }))
        .filter(update => update.img && update.img !== DEFAULT_ICON);
}

/** Template context for the list on the actor sheets. */
export function backgroundRows(items) {
    return items
        .map(item => {
            const level = clampLevel(item.system.level);
            const info = String(item.system.info ?? "").trim();
            return {
                id: item.id,
                name: item.name,
                level,
                label: info ? `${item.name} (${info})` : item.name,
                tooltip: item.system.descriptions?.[`level${level}`] ?? "",
                dots: Array.from({ length: MAX_LEVEL }, (_, i) => ({ level: i + 1, filled: i < level }))
            };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
}
