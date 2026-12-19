// Maneuvers are items of type "maneuver". Pure helpers, no Foundry globals.

import { BACKGROUND_TYPE } from "./backgrounds.js";

export const MANEUVER_TYPE = "maneuver";

export const SPEED_ATTRIBUTES = ["dexterity", "wits"];
export const DAMAGE_ATTRIBUTES = ["strength", "intelligence"];
export const TECHNIQUES = [
    "punch", "kick", "block", "grab", "athletics", "focus",
    "archery", "axe", "blunt", "flail", "knive", "spear", "staff", "sword", "thrown", "whip", "firearm"
];
// Backgrounds whose level adds to the damage (natural weapons); more can follow
export const DAMAGE_BACKGROUNDS = ["Animal Hybrid", "Elemental"];
// Move: the athletics technique, or a fixed value that the rules write out as a word
export const MOVE_BASES = { athletics: null, none: 0, one: 1, two: 2 };
// In the order of the rules; also the order on the character sheet
export const MODIFIERS = [
    "aerial", "crouching", "knockdown", "aerialKnockdown", "knockback",
    "abortable", "sustainedHold", "extraDamageRolls", "moveAfterAttack"
];
export const COSTS = [0, 1, 2];

const num = value => Number(value) || 0;
const NO_DAMAGE = "–";

/** Speed, damage and move of a maneuver for one character. damage is null if the maneuver does none. */
export function maneuverStats(system, actor, backgroundLevels = new Map()) {
    const attribute = key => (key ? num(actor.attributes?.[key]?.value) : 0);

    const speed = attribute(system.speed?.attribute) + num(system.speed?.fixed);

    const { attribute: damageAttribute = "", bonus = "", fixed = 0 } = system.damage ?? {};
    let bonusValue = 0;
    const [kind, ...rest] = String(bonus).split(":");
    const name = rest.join(":");
    if (kind === "technique") bonusValue = num(actor.techniques?.[name]?.value);
    else if (kind === "background") bonusValue = num(backgroundLevels.get(name));
    const hasDamage = Boolean(damageAttribute || bonus || num(fixed) !== 0);
    const damage = hasDamage ? attribute(damageAttribute) + bonusValue + num(fixed) : null;

    const base = system.move?.base ?? "none";
    const baseValue = base === "athletics" ? num(actor.techniques?.athletics?.value) : num(MOVE_BASES[base]);
    const move = baseValue + num(system.move?.fixed);

    return { speed, damage, move };
}

/** Cost and modifiers as short list, e.g. ["1C", "1W", "aerial"]. modifierLabel turns a modifier key into text. */
export function maneuverTags(system, modifierLabel) {
    const tags = [];
    if (num(system.cost?.chi) > 0) tags.push(`${num(system.cost.chi)}C`);
    if (num(system.cost?.willpower) > 0) tags.push(`${num(system.cost.willpower)}W`);
    for (const key of MODIFIERS) if (system.modifiers?.[key]) tags.push(modifierLabel(key));
    return tags;
}

const escapeHtml = text => String(text)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const paragraph = text => `<p>${escapeHtml(text).replace(/\r?\n/g, "<br>")}</p>`;

/** HTML for the mouse-over of a maneuver; empty if there is nothing to read. */
export function maneuverTooltip(system, systemLabel) {
    const description = String(system.description ?? "").trim();
    const rules = String(system.rules ?? "").trim();
    return [
        description && paragraph(description),
        rules && `<p><strong>${escapeHtml(systemLabel)}</strong></p>${paragraph(rules)}`
    ].filter(Boolean).join("");
}

const SORT_STEP = 10;

/** The maneuver items in the order of the sheet: by their sort value, equal values by name. */
export function orderManeuvers(items) {
    return [...items]
        .filter(item => item.type === MANEUVER_TYPE)
        .sort((a, b) => num(a.sort) - num(b.sort) || a.name.localeCompare(b.name));
}

/** Sort value that puts a new maneuver behind all existing ones. */
export function nextManeuverSort(items) {
    return Math.max(0, ...orderManeuvers(items).map(item => num(item.sort))) + SORT_STEP;
}

/**
 * Moves one maneuver next to another one. Returns the updates ({ _id, sort }) that number the list
 * in the new order; empty if nothing changes.
 */
export function moveManeuver(items, id, targetId, before) {
    const ordered = orderManeuvers(items);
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

/** Template context for the maneuver list of the actor sheets. items are all items of the actor. */
export function maneuverRows(items, actor, modifierLabel, systemLabel) {
    const backgroundLevels = new Map(items
        .filter(item => item.type === BACKGROUND_TYPE)
        .map(item => [item.name, num(item.system.level)]));
    return orderManeuvers(items)
        .map(item => {
            const { speed, damage, move } = maneuverStats(item.system, actor, backgroundLevels);
            return {
                id: item.id,
                name: item.name,
                speed,
                damage: damage ?? NO_DAMAGE,
                move,
                tags: maneuverTags(item.system, modifierLabel).join(", "),
                tooltip: maneuverTooltip(item.system, systemLabel)
            };
        });
}

const option = (value, label, selected) => ({ value, label, selected });

/** Choices of the editor. label turns a language key into text. */
export function maneuverOptions(system, label) {
    const none = label("SFVTT.Maneuver.None");
    const attributes = (keys, current) => [
        option("", none, !current),
        ...keys.map(key => option(key, label(`sf.attributes.${key}`), current === key))
    ];
    const bonus = String(system.damage?.bonus ?? "");
    const costs = current => COSTS.map(n => option(String(n), String(n), num(current) === n));
    const moveBase = system.move?.base ?? "none";

    return {
        speedAttributes: attributes(SPEED_ATTRIBUTES, system.speed?.attribute),
        damageAttributes: attributes(DAMAGE_ATTRIBUTES, system.damage?.attribute),
        damageNoBonusSelected: !bonus,
        damageTechniques: TECHNIQUES.map(key => option(`technique:${key}`, label(`sf.techniques.${key}`), bonus === `technique:${key}`)),
        damageBackgrounds: DAMAGE_BACKGROUNDS.map(name => option(`background:${name}`, name, bonus === `background:${name}`)),
        moveBases: Object.keys(MOVE_BASES).map(key => option(
            key,
            key === "athletics" ? label("sf.techniques.athletics") : label(`SFVTT.Maneuver.Move.${key}`),
            moveBase === key
        )),
        chiCosts: costs(system.cost?.chi),
        willpowerCosts: costs(system.cost?.willpower),
        modifiers: MODIFIERS.map(key => ({
            key,
            label: label(`SFVTT.Maneuver.Modifier.${key}`),
            checked: !!system.modifiers?.[key]
        }))
    };
}
