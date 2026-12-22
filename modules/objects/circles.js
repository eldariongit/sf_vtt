// Data of the circle sheet: which circles and boxes each value shows. Pure helpers, no Foundry globals.

export const CIRCLE_GROUPS = [
    "physical", "social", "mental", "talents", "skills", "knowledges", "techniques", "weaponTechniques"
];
export const BLOCKS = ["attributes", "abilities", "techniques", "resources", "renown"];
export const RESOURCE_CIRCLES = { health: 20, chi: 10, willpower: 10 };
export const RENOWN_CIRCLES = 10;

const ATTRIBUTES = {
    physical: ["strength", "dexterity", "stamina"],
    social: ["charisma", "manipulation", "appearance"],
    mental: ["perception", "intelligence", "wits"]
};
const ABILITIES = ["talents", "skills", "knowledges"];
const TECHNIQUE_COLUMNS = [["punch", "kick"], ["block", "grab"], ["athletics", "focus"]];
const WEAPON_COLUMNS = [["archery", "axe", "blunt", "flail"], ["knive", "spear", "staff", "sword"], ["thrown", "whip", "firearm"]];

const num = value => Number(value) || 0;
const range = count => Array.from({ length: count }, (_, i) => i + 1);
const dots = (value, count) => range(count).map(level => ({ level, filled: level <= value }));

/** 5 or 8 circles as set for the group; 8 if the value would not fit into 5. */
export function circleCount(system, group, value) {
    const setting = num(system.circles?.[group]) === 8 ? 8 : 5;
    return value > setting ? 8 : setting;
}

/** Value after a click on a circle or box: the last filled one is emptied again. */
export const clickedValue = (current, level) => (level === current ? level - 1 : level);

/** Ticked boxes of a resource: the points between its maximum and its current value. */
export function usedPoints({ total, current }) {
    return Math.min(num(total), Math.max(0, num(total) - num(current)));
}

function row(system, unlocked, block, group, path, entry) {
    const value = num(entry.value);
    return {
        label: entry.label, path, block, unlocked: unlocked.has(block),
        dots: dots(value, circleCount(system, group, value))
    };
}

export function attributeColumns(system, unlocked) {
    return Object.entries(ATTRIBUTES).map(([group, keys]) => ({
        title: `sf.attributes.${group}`,
        rows: keys.map(key => row(system, unlocked, "attributes", group, `system.attributes.${key}.value`, system.attributes[key]))
    }));
}

export function abilityColumns(system, unlocked) {
    const extended = system.settings.showExtendedSkills.value;
    return ABILITIES.map(group => ({
        title: `sf.abilities.${group}`,
        rows: Object.entries(system.abilities[group])
            .filter(([, ability]) => extended || !ability.extended)
            .map(([key, ability]) => row(system, unlocked, "abilities", group, `system.abilities.${group}.${key}.value`, ability))
    }));
}

export function techniqueColumns(system, unlocked) {
    const columns = (layout, group) => layout.map(keys => ({
        rows: keys.map(key => row(system, unlocked, "techniques", group, `system.techniques.${key}.value`, system.techniques[key]))
    }));
    return { basic: columns(TECHNIQUE_COLUMNS, "techniques"), weapons: columns(WEAPON_COLUMNS, "weaponTechniques") };
}

/** Health, Chi and Willpower: circles for the maximum, boxes for the used points. */
export function resourceTracks(system, unlocked) {
    return Object.entries(RESOURCE_CIRCLES).map(([key, count]) => {
        const resource = system.resources[key];
        const used = usedPoints(resource);
        return {
            key, label: `sf.resources.${key}`, block: "resources", wide: key === "health", unlocked: unlocked.has("resources"),
            path: `system.resources.${key}.total`,
            dots: dots(num(resource.total), count),
            boxes: range(count).map(level => ({ level, ticked: level <= used, off: level > num(resource.total) }))
        };
    });
}

/** Glory and Honor: circles for the permanent value, boxes for the temporary one. */
export function renownTracks(system, unlocked) {
    return ["glory", "honor"].map(key => {
        const renown = system.renown[key];
        return {
            key, label: `sf.renown.${key}`, block: "renown", unlocked: unlocked.has("renown"),
            path: `system.renown.${key}.permanent`,
            dots: dots(num(renown.permanent), RENOWN_CIRCLES),
            boxes: range(RENOWN_CIRCLES).map(level => ({ level, ticked: level <= num(renown.temp), off: false }))
        };
    });
}
