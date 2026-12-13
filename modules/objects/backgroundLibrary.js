// The library is a world compendium: created and filled once by the GM, then maintained by the GM.
// The one-liners are reminders in our own words, not rulebook text.

import { BACKGROUND_TYPE } from "./backgrounds.js";

const LIBRARY_NAME = "sf-backgrounds";
export const LIBRARY_ID = `world.${LIBRARY_NAME}`;

export const RULE_BACKGROUNDS = [
    { name: "Allies", "img": "systems/sf_vtt/assets/icons/allies.png", descriptions: ["One friend who helps now and then", "Two friends who will back you up", "A few reliable allies, one with some influence", "Several capable allies", "A strong circle that stands by you in real danger"] },
    { name: "Backing", "img": "systems/sf_vtt/assets/icons/backing.png", descriptions: ["A small local sponsor", "A sponsor with some money and contacts", "A well-known backer covering your costs", "A powerful organisation supports you", "A backer with worldwide reach"] },
    { name: "Contacts", "img": "systems/sf_vtt/assets/icons/contacts.png", descriptions: ["One useful source of information", "Sources in two different areas", "A solid network in your city", "Informants in many countries", "Someone to ask almost anywhere"] },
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

/** GM only: returns the library, creating and filling it if needed. */
export async function ensureBackgroundLibrary() {
    const pack = game.packs.get(LIBRARY_ID)
        ?? await foundry.documents.collections.CompendiumCollection.createCompendium({
            type: "Item", name: LIBRARY_NAME, label: game.i18n.localize("SFVTT.Background.Library")
        });
    const index = await pack.getIndex();
    if (!index.size) {
        console.log("DEBUG: filling background library", pack.collection);
        await Item.createDocuments(RULE_BACKGROUNDS.map(itemData), { pack: pack.collection });
    }
    return pack;
}
