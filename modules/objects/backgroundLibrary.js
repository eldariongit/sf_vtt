// The library is a world compendium, maintained by the GM. Each rule entry below is added to it once.
// The one-liners are reminders in our own words, not rulebook text.

import { BACKGROUND_TYPE } from "./backgrounds.js";

const LIBRARY_NAME = "sf-backgrounds";
export const LIBRARY_ID = `world.${LIBRARY_NAME}`;
// Names of the rule entries this world already got, so removed or renamed ones stay away
const SEEDED = "seededBackgrounds";

export function registerBackgroundSettings() {
    game.settings.register("sf_vtt", SEEDED, { scope: "world", config: false, type: Array, default: [] });
}

export const RULE_BACKGROUNDS = [
    { name: "Allies", "img": "systems/sf_vtt/assets/icons/allies.png", descriptions: ["One friend who helps now and then", "Two friends who will back you up", "A few reliable allies, one with some influence", "Several capable allies", "A strong circle that stands by you in real danger"] },
    { name: "Animal Companion", "img": "systems/sf_vtt/assets/icons/animal_companion.png", descriptions: ["A small, trained pet", "An unusual or even rare animal", "A loyal companion with unique abilities", "A powerful companion with special abilities", "A legendary companion with extraordinary abilities"] },
    { name: "Animal Hybrid", "img": "systems/sf_vtt/assets/icons/animal_hybrid.png", descriptions: ["As a child you stood apart; others seemed timid and delicate", "You share a bond with nature that few can grasp or value", "Long solitude in the wild has taught your body to adapt and changed it", "Crowds and rules wear on you; you belong outdoors and look plainly beastlike", "Hardly human now: a powerful, efficient body and the instincts of a predator"] },
    { name: "Arena", "img": "systems/sf_vtt/assets/icons/arena.png", descriptions: ["A small backyard ring", "A private dojo or cellar", "A well-equipped combat ground", "A prestigious venue", "An arena befitting a world warrior"] },
    { name: "Backing", "img": "systems/sf_vtt/assets/icons/backing.png", descriptions: ["A small local sponsor", "A sponsor with some money and contacts", "A well-known backer covering your costs", "A powerful organisation supports you", "A backer with worldwide reach"] },
    { name: "Clan Heritage", "img": "systems/sf_vtt/assets/icons/clan_heritage.png", descriptions: ["You have knowledge of the clan", "The clan teaches you some simple lessons", "You reached the rank of Genin", "You reached the rank of Chunin", "You reached the rank of Jonin"] },
    { name: "Contacts", "img": "systems/sf_vtt/assets/icons/contacts.png", descriptions: ["One useful source of information", "Sources in two different areas", "A solid network in your city", "Informants in many countries", "Someone to ask almost anywhere"] },
    { name: "Cybernetics", "img": "systems/sf_vtt/assets/icons/cybernetics.png", descriptions: ["One limb or area of the body are enhanced or replaced", "Two limbs or areas of the body are enhanced or replaced", "Three limbs or areas of the body are enhanced or replaced", "Four limbs or areas of the body are enhanced or replaced", "Five limbs or areas of the body are enhanced or replaced"] },
    { name: "Elemental", "img": "systems/sf_vtt/assets/icons/elemental.png", descriptions: ["You can shape your element in simple ways", "You have a fair grip on your chosen element", "The element obeys you, but mastery is still ahead", "Years of practice since youth let you work astonishing feats with your element", "Immense power answers your call and lets you work true wonders"] },
    { name: "Fame", "img": "systems/sf_vtt/assets/icons/fame.png", descriptions: ["Known in your neighbourhood", "Known on the local fight scene", "Known nationwide to fight fans", "Recognised in many countries", "A household name"] },
    { name: "Manager", "img": "systems/sf_vtt/assets/icons/manager.png", descriptions: ["An amateur who books small fights", "Knows the local promoters", "An experienced manager with good bookings", "Opens doors to major tournaments", "One of the best in the business"] },
    { name: "Resources", "img": "systems/sf_vtt/assets/icons/resources.png", descriptions: ["Little savings, modest living", "A steady middle income", "Comfortable, can afford travel", "Wealthy", "Extremely rich"] },
    { name: "Sensei", "img": "systems/sf_vtt/assets/icons/sensei.png", descriptions: ["A teacher of modest skill", "A competent teacher of your style", "A respected master", "A renowned master with rare techniques", "A legend of your style"] },
    { name: "Staff", "img": "systems/sf_vtt/assets/icons/staff.png", descriptions: ["One helper", "A small team of two or three", "A trained team for daily needs", "A large staff with specialists", "A whole organisation works for you"] }
];

const itemData = ({ name, img, descriptions }) => ({
    name,
    img,
    type: BACKGROUND_TYPE,
    system: { level: 1, descriptions: Object.fromEntries(descriptions.map((text, i) => [`level${i + 1}`, text])) }
});

/** GM only: returns the library, creating it and adding new rule entries if needed. */
export async function ensureBackgroundLibrary() {
    const pack = game.packs.get(LIBRARY_ID)
        ?? await foundry.documents.collections.CompendiumCollection.createCompendium({
            type: "Item", name: LIBRARY_NAME, label: game.i18n.localize("SFVTT.Background.Library")
        });
    const index = await pack.getIndex();
    if (pack.locked) return pack;

    const present = new Set(Array.from(index.values(), entry => entry.name));
    const seeded = new Set(game.settings.get("sf_vtt", SEEDED));
    // An emptied library is filled again completely
    const missing = RULE_BACKGROUNDS.filter(b => !index.size || (!present.has(b.name) && !seeded.has(b.name)));
    if (missing.length) {
        console.log("DEBUG: adding to background library", missing.map(b => b.name));
        await Item.createDocuments(missing.map(itemData), { pack: pack.collection });
    }
    const names = RULE_BACKGROUNDS.map(b => b.name);
    if (names.some(name => !seeded.has(name))) await game.settings.set("sf_vtt", SEEDED, [...new Set([...seeded, ...names])]);
    return pack;
}
