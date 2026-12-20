// Combos are items of type "combo": two or three chained maneuvers. Pure helpers, no Foundry globals.

import { MANEUVER_TYPE } from "./maneuvers.js";
import { orderItems, nextSort } from "./itemOrder.js";

export const COMBO_TYPE = "combo";
export const COMBO_SLOTS = ["first", "second", "third"];
const SLOT_LABELS = { first: "SFVTT.Combo.First", second: "SFVTT.Combo.Second", third: "SFVTT.Combo.Third" };

// Basic maneuvers need no item, only the technique. `jumping` ones also need the maneuver "Jump".
const BASIC_MANEUVERS = [
    { technique: "punch", names: ["Jab Punch", "Strong Punch", "Fierce Punch"], jumping: true },
    { technique: "kick", names: ["Short Kick", "Forward Kick", "Roundhouse Kick"], jumping: true },
    { technique: "block", names: ["Block"] },
    { technique: "grab", names: ["Grab"] }
];

const num = value => Number(value) || 0;
const is = (name, other) => String(name).trim().toLowerCase() === other;

/** Names of all maneuvers this character can chain. */
export function comboChoices(actor) {
    const maneuvers = orderItems(actor.items, MANEUVER_TYPE);
    const canJump = maneuvers.some(item => is(item.name, "jump"));

    const basic = BASIC_MANEUVERS
        .filter(({ technique }) => num(actor.system.techniques?.[technique]?.value) > 0)
        .flatMap(({ names, jumping }) => (jumping && canJump ? [...names, ...names.map(name => `Jumping ${name}`)] : names));
    const own = maneuvers.filter(item => !item.system.modifiers?.noCombo).map(item => item.name);

    return [...new Set([...basic, ...own])];
}

/** "Block - Short Kick[+4]": every maneuver after the first gets a bonus, a bigger one after Block. */
export function comboText(system, dizzyLabel) {
    const chain = COMBO_SLOTS.map(slot => system[slot]).filter(Boolean);
    const text = chain
        .map((name, i) => (i ? `${name}[+${is(chain[i - 1], "block") ? 4 : 2}]` : name))
        .join(" - ");
    return text && system.dizzy ? `${text} (${dizzyLabel})` : text;
}

/** The three combo boxes of the editor. label turns a language key into text. */
export function comboSlots(system, choices, label) {
    return COMBO_SLOTS.map(key => {
        const current = system[key] ?? "";
        // Keep a stored maneuver that is no longer in the list, the form would drop it silently
        const names = current && !choices.includes(current) ? [...choices, current] : choices;
        return {
            key,
            label: label(SLOT_LABELS[key]),
            options: ["", ...names].map(value => ({ value, selected: value === current }))
        };
    });
}

/** Template context for the combo list of the actor sheets. items are all items of the actor. */
export function comboRows(items, dizzyLabel) {
    return orderItems(items, COMBO_TYPE)
        .map(item => ({ id: item.id, text: comboText(item.system, dizzyLabel) || item.name }));
}

/** Sort value that puts a new combo behind all existing ones. */
export function nextComboSort(items) {
    return nextSort(items, COMBO_TYPE);
}
